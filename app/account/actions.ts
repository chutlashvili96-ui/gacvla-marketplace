"use server";

import { randomUUID } from "node:crypto";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth/session";
import { createBogSplitOrder, getBogAccessToken } from "@/lib/payments/bog";
import { normalizePhone } from "@/lib/contact-links";
import { cities } from "@/lib/data/locations";
import { parseAvatar } from "@/lib/avatar-art";
import { routes } from "@/lib/routes";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";

export async function savePayoutAccount(formData: FormData) {
  const user = await getCurrentUser();
  if (!user) redirect(routes.loginThen(routes.account));
  const iban = String(formData.get("iban") ?? "").replace(/\s/g, "").toUpperCase();
  if (!/^GE[0-9]{2}[A-Z]{2}[0-9A-Z]{16}$/.test(iban)) redirect(`${routes.account}?payout=invalid`);
  const supabase = await createSupabaseServerClient();
  if (!supabase) redirect(`${routes.account}?payout=error`);
  const { error } = await supabase.from("seller_payout_accounts").upsert({
    user_id: user.id,
    iban,
    updated_at: new Date().toISOString(),
  });
  if (error) {
    console.error("Seller payout account save failed:", error.code);
    redirect(`${routes.account}?payout=error`);
  }
  revalidatePath(routes.account);
  redirect(`${routes.account}?payout=saved`);
}

export async function checkoutListing(formData: FormData) {
  const user = await getCurrentUser();
  if (!user) redirect(routes.loginThen(routes.account));
  if (!process.env.SUPABASE_SERVICE_ROLE_KEY || !process.env.BOG_CLIENT_ID || !process.env.BOG_CLIENT_SECRET) {
    redirect(`${routes.account}?payment=setup`);
  }
  const listingId = String(formData.get("listingId") ?? "");
  if (!/^[0-9a-f]{8}-[0-9a-f-]{27}$/i.test(listingId)) redirect(`${routes.account}?payment=invalid`);
  const supabase = await createSupabaseServerClient();
  if (!supabase) redirect(`${routes.account}?payment=unavailable`);
  const idempotencyKey = randomUUID();
  const { data: orderId, error: createError } = await supabase.rpc("create_market_order", {
    p_listing_id: listingId,
    p_idempotency_key: idempotencyKey,
  });
  if (createError || !orderId) {
    console.error("Order creation failed:", createError?.code);
    redirect(`${routes.account}?payment=unavailable`);
  }

  const admin = createSupabaseAdminClient();
  if (!admin) redirect(`${routes.account}?payment=setup`);
  const orderResult = await admin.from("market_orders").select("id,amount_gel,seller_id,listing_id,idempotency_key,provider_order_id").eq("id", orderId).single();
  if (orderResult.error || !orderResult.data) {
    console.error("Order checkout lookup failed:", orderResult.error?.code);
    await admin.from("market_orders").update({ status: "payment_failed" }).eq("id", orderId).eq("status", "pending_payment");
    await admin.from("listings").update({ status: "active" }).eq("id", listingId).eq("status", "reserved");
    redirect(`${routes.account}?payment=setup`);
  }
  const [listingResult, payoutResult] = await Promise.all([
    admin.from("listings").select("title").eq("id", listingId).single(),
    admin.from("seller_payout_accounts").select("iban").eq("user_id", orderResult.data.seller_id).maybeSingle(),
  ]);
  if (listingResult.error || payoutResult.error || !listingResult.data || !payoutResult.data) {
    console.error("Order checkout data lookup failed:", listingResult.error?.code ?? payoutResult.error?.code);
    await admin.from("market_orders").update({ status: "payment_failed" }).eq("id", orderId).eq("status", "pending_payment");
    await admin.from("listings").update({ status: "active" }).eq("id", listingId).eq("status", "reserved");
    redirect(`${routes.account}?payment=setup`);
  }
  if (orderResult.data.provider_order_id) {
    let existingCheckoutUrl: string;
    try {
      const existing = await getBogAccessToken();
      const { redirectUrl } = await createBogSplitOrder({
        accessToken: existing,
        orderId: String(orderId),
        idempotencyKey: orderResult.data.idempotency_key,
        amountGel: Number(orderResult.data.amount_gel),
        listingId,
        title: listingResult.data.title,
        sellerIban: payoutResult.data.iban,
        origin: process.env.NEXT_PUBLIC_SITE_URL?.replace(/\/$/, "") ?? "https://gacvla-marketplace.vercel.app",
      });
      existingCheckoutUrl = redirectUrl;
    } catch (error) {
      console.error("BOG checkout retry failed:", error instanceof Error ? error.message : "unknown error");
      redirect(`${routes.account}?payment=unavailable`);
    }
    redirect(existingCheckoutUrl);
  }

  let checkoutUrl: string;
  try {
    const accessToken = await getBogAccessToken();
    const origin = process.env.NEXT_PUBLIC_SITE_URL?.replace(/\/$/, "") ?? "https://gacvla-marketplace.vercel.app";
    const checkout = await createBogSplitOrder({
      accessToken,
      orderId: String(orderId),
      idempotencyKey: orderResult.data.idempotency_key,
      amountGel: Number(orderResult.data.amount_gel),
      listingId,
      title: listingResult.data.title,
      sellerIban: payoutResult.data.iban,
      origin,
    });
    const { error: saveProviderIdError } = await admin.from("market_orders")
      .update({ provider_order_id: checkout.providerOrderId })
      .eq("id", orderId)
      .eq("status", "pending_payment");
    if (saveProviderIdError) throw new Error(`Could not save provider order (${saveProviderIdError.code})`);
    checkoutUrl = checkout.redirectUrl;
  } catch (error) {
    console.error("BOG checkout initialization failed:", error instanceof Error ? error.message : "unknown error");
    await admin.from("market_orders").update({ status: "payment_failed" }).eq("id", orderId).eq("status", "pending_payment");
    await admin.from("listings").update({ status: "active" }).eq("id", listingId).eq("status", "reserved");
    redirect(`${routes.account}?payment=unavailable`);
  }
  redirect(checkoutUrl);
}

export async function completeOrder(formData: FormData) {
  const user = await getCurrentUser();
  if (!user) redirect(routes.loginThen(routes.account));
  const orderId = String(formData.get("orderId") ?? "");
  if (!/^[0-9a-f]{8}-[0-9a-f-]{27}$/i.test(orderId)) redirect(`${routes.account}?order=invalid`);
  const supabase = await createSupabaseServerClient();
  if (!supabase) redirect(`${routes.account}?order=error`);
  const { error } = await supabase.rpc("complete_market_order", { p_order_id: orderId });
  if (error) {
    console.error("Order completion failed:", error.code);
    redirect(`${routes.account}?order=error`);
  }
  revalidatePath(routes.account);
  redirect(`${routes.account}?order=completed`);
}

export async function updateProfile(formData: FormData) {
  const user = await getCurrentUser();
  if (!user) redirect(routes.loginThen("/account/edit"));
  const fullName = String(formData.get("fullName") ?? "").trim().replace(/\s+/g, " ");
  const bio = String(formData.get("bio") ?? "").trim();
  const cityName = String(formData.get("city") ?? "");
  const city = cities.find((c) => c.name === cityName)?.name ?? null;
  if (fullName.length < 2 || fullName.length > 100) redirect("/account/edit?error=name");
  if (bio.length > 500) redirect("/account/edit?error=bio");
  const phone = String(formData.get("phone") ?? "").trim();
  if (phone && !/^[+0-9()\-\s]{6,32}$/.test(phone)) redirect("/account/edit?error=phone");
  const whatsappEnabled = formData.get("whatsappEnabled") === "on";
  const telegramEnabled = formData.get("telegramEnabled") === "on";
  const telegramUsername = String(formData.get("telegramUsername") ?? "").trim().replace(/^@/, "");
  if (telegramUsername && !/^[A-Za-z0-9_]{5,32}$/.test(telegramUsername)) redirect("/account/edit?error=telegram");
  if ((whatsappEnabled || (telegramEnabled && !telegramUsername)) && !normalizePhone(phone)) redirect("/account/edit?error=phone");
  const supabase = await createSupabaseServerClient();
  if (!supabase) redirect("/account/edit?error=save");
  const { error } = await supabase.from("profiles").update({ full_name: fullName, bio: bio || null, city, phone: phone || null, whatsapp_enabled: whatsappEnabled, telegram_enabled: telegramEnabled, telegram_username: telegramUsername || null }).eq("id", user.id);
  if (error) {
    console.error("Profile update failed:", error.code);
    redirect("/account/edit?error=save");
  }
  revalidatePath(routes.account);
  revalidatePath(`/u/${user.id}`);
  redirect(`${routes.account}?profile=saved`);
}

const avatarTypes: Record<string, string> = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp" };

export async function updateAvatar(formData: FormData) {
  const user = await getCurrentUser();
  if (!user) redirect(routes.loginThen("/account/edit"));
  const supabase = await createSupabaseServerClient();
  if (!supabase) redirect("/account/edit?error=avatar");
  if (formData.get("remove") === "1") {
    await supabase.from("profiles").update({ avatar_url: null }).eq("id", user.id);
    revalidatePath(`/u/${user.id}`);
    redirect("/account/edit?avatar=removed");
  }
  const file = formData.get("avatar");
  if (!(file instanceof File) || file.size === 0) redirect("/account/edit?error=avatar-none");
  const ext = avatarTypes[file.type];
  if (!ext) redirect("/account/edit?error=avatar-type");
  if (file.size > 2 * 1024 * 1024) redirect("/account/edit?error=avatar-size");
  const path = `${user.id}/avatar-${Date.now()}.${ext}`;
  const { error: uploadError } = await supabase.storage.from("avatars").upload(path, file, { contentType: file.type, upsert: false });
  if (uploadError) {
    console.error("Avatar upload failed:", uploadError.message);
    redirect("/account/edit?error=avatar-upload");
  }
  const { data } = supabase.storage.from("avatars").getPublicUrl(path);
  const { error } = await supabase.from("profiles").update({ avatar_url: data.publicUrl }).eq("id", user.id);
  if (error) {
    console.error("Avatar save failed:", error.code, error.message);
    redirect(`/account/edit?error=avatar&code=${encodeURIComponent(error.code ?? "")}`);
  }
  revalidatePath(routes.account);
  revalidatePath(`/u/${user.id}`);
  redirect("/account/edit?avatar=saved");
}

/** Saves a built-in cartoon avatar (validated code) instead of a photo. */
export async function saveAvatarArt(code: string) {
  const user = await getCurrentUser();
  if (!user) redirect(routes.loginThen("/account/edit"));
  if (!parseAvatar(code)) redirect("/account/edit?error=avatar");
  const supabase = await createSupabaseServerClient();
  if (!supabase) redirect("/account/edit?error=avatar");
  const { error } = await supabase.from("profiles").update({ avatar_url: code }).eq("id", user.id);
  if (error) {
    console.error("Avatar art save failed:", error.code, error.message);
    redirect(`/account/edit?error=avatar&code=${encodeURIComponent(error.code ?? "")}`);
  }
  revalidatePath(routes.account);
  revalidatePath(`/u/${user.id}`);
  redirect("/account/edit?avatar=saved");
}
