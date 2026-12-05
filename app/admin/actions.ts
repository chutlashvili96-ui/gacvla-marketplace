"use server";

import { revalidatePath, revalidateTag } from "next/cache";
import { categories } from "@/lib/data/categories";
import { PLATFORM_SETTINGS_TAG } from "@/lib/platform-settings";
import { logError } from "@/lib/log";
import { redirect } from "next/navigation";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { getCurrentUser } from "@/lib/auth/session";
import { routes } from "@/lib/routes";

export async function setUserSuspension(formData: FormData) {
  const user = await getCurrentUser();
  if (!user) redirect(routes.loginThen(routes.admin));
  if (user.role !== "admin") redirect(routes.account);

  const userId = String(formData.get("userId") ?? "");
  const suspended = formData.get("suspended") === "true";
  if (!/^[0-9a-f]{8}-[0-9a-f-]{27}$/i.test(userId)) redirect(`${routes.admin}?error=invalid`);

  const supabase = await createSupabaseServerClient();
  if (!supabase) redirect(`${routes.admin}?error=setup`);

  const { error } = await supabase.rpc("admin_set_user_suspended", {
    p_user_id: userId,
    p_is_suspended: suspended,
  });
  if (error) {
    console.error("Admin user moderation failed:", error.code);
    redirect(`${routes.admin}?error=update`);
  }

  revalidatePath(routes.admin);
  revalidatePath(routes.account);
  redirect(`${routes.admin}?updated=1`);
}


const uuidPattern = /^[0-9a-f]{8}-[0-9a-f-]{27}$/i;

async function requireAdmin() {
  const user = await getCurrentUser();
  if (!user) redirect(routes.loginThen(routes.admin));
  if (user.role !== "admin") redirect(routes.account);
  const supabase = await createSupabaseServerClient();
  if (!supabase) redirect(`${routes.admin}?error=setup`);
  return { user, supabase };
}

export async function updateManagedProfile(formData: FormData) {
  const { supabase } = await requireAdmin();
  const userId = String(formData.get("userId") ?? "");
  const fullName = String(formData.get("fullName") ?? "").trim();
  const phone = String(formData.get("phone") ?? "").trim();
  const city = String(formData.get("city") ?? "").trim();
  const district = String(formData.get("district") ?? "").trim();
  const bio = String(formData.get("bio") ?? "").trim();
  if (!uuidPattern.test(userId) || fullName.length < 2 || fullName.length > 60 || phone.length > 32 || city.length > 80 || district.length > 80 || bio.length > 500) {
    redirect(`${routes.adminUser(userId)}?error=invalid`);
  }

  const { error } = await supabase.rpc("admin_update_profile", {
    p_user_id: userId,
    p_full_name: fullName,
    p_phone: phone,
    p_city: city,
    p_district: district,
    p_bio: bio,
  });
  if (error) {
    console.error("Admin profile update failed:", error.code);
    redirect(`${routes.adminUser(userId)}?error=update`);
  }

  revalidatePath(routes.admin);
  revalidatePath(routes.adminUser(userId));
  redirect(`${routes.adminUser(userId)}?updated=1`);
}

export async function sendManagedPasswordReset(formData: FormData) {
  const { supabase } = await requireAdmin();
  const userId = String(formData.get("userId") ?? "");
  if (!uuidPattern.test(userId)) redirect(`${routes.admin}?error=invalid`);

  const { data, error: lookupError } = await supabase.rpc("admin_get_user_details", { p_user_id: userId });
  const target = Array.isArray(data) ? data[0] as { email?: string | null } | undefined : undefined;
  if (lookupError || !target?.email) {
    console.error("Admin password reset target lookup failed:", lookupError?.code);
    redirect(`${routes.adminUser(userId)}?error=lookup`);
  }

  const origin = process.env.NEXT_PUBLIC_SITE_URL?.replace(/\/$/, "") ?? "https://gacvla-marketplace.vercel.app";
  const { error } = await supabase.auth.resetPasswordForEmail(target.email, {
    redirectTo: `${origin}/auth/confirm?next=/auth/update-password`,
  });
  if (error) {
    console.error("Admin password reset email failed:", error.code);
    const kind = error.code === "over_email_send_rate_limit" || error.code === "over_request_rate_limit" ? "rate" : "reset";
    redirect(`${routes.adminUser(userId)}?error=${kind}`);
  }

  revalidatePath(routes.adminUser(userId));
  redirect(`${routes.adminUser(userId)}?reset=sent`);
}

const settingsListingTypes = ["sell", "exchange", "free", "wanted"] as const;

/** Saves the platform switches (payments, listing types, hidden categories). */
export async function updatePlatformSettings(formData: FormData) {
  const user = await getCurrentUser();
  if (!user) redirect(routes.loginThen(routes.admin));
  if (user.role !== "admin") redirect(routes.account);

  const types = settingsListingTypes.filter((type) => formData.getAll("types").includes(type));
  const hidden = categories.map((c) => c.slug).filter((slug) => formData.getAll("hidden").includes(slug));
  const payments = formData.get("payments") === "on";
  if (!types.length || (payments && !types.includes("sell"))) redirect(`${routes.admin}?settings=invalid`);

  const supabase = await createSupabaseServerClient();
  if (!supabase) redirect(`${routes.admin}?settings=error`);
  const { error } = await supabase.rpc("admin_update_platform_settings", {
    p_payments_enabled: payments,
    p_enabled_listing_types: types,
    p_hidden_category_slugs: hidden,
  });
  if (error) {
    logError("Platform settings update failed", error);
    redirect(`${routes.admin}?settings=${error.code === "PGRST202" ? "setup" : "error"}`);
  }
  revalidateTag(PLATFORM_SETTINGS_TAG, { expire: 0 });
  revalidatePath("/", "layout");
  redirect(`${routes.admin}?settings=saved`);
}

/** Marks an order that needed manual review as handled. */
export async function resolveOrderReview(formData: FormData) {
  const user = await getCurrentUser();
  if (!user || user.role !== "admin") redirect(routes.account);
  const orderId = String(formData.get("orderId") ?? "");
  if (!/^[0-9a-f]{8}-[0-9a-f-]{27}$/i.test(orderId)) redirect(`${routes.admin}?error=invalid`);
  const supabase = await createSupabaseServerClient();
  if (!supabase) redirect(`${routes.admin}?error=setup`);
  const { error } = await supabase.rpc("admin_resolve_order_review", { p_order_id: orderId });
  if (error) logError("Resolve order review failed", error);
  revalidatePath(routes.admin);
  redirect(routes.admin);
}

/** Marks a contact-form message as handled (admins only; enforced by RLS as well). */
export async function markContactHandled(formData: FormData) {
  const user = await getCurrentUser();
  if (!user || user.role !== "admin") redirect(routes.account);
  const id = String(formData.get("messageId") ?? "");
  if (!/^[0-9a-f]{8}-[0-9a-f-]{27}$/i.test(id)) redirect(`${routes.admin}?error=invalid`);
  const supabase = await createSupabaseServerClient();
  if (!supabase) redirect(`${routes.admin}?error=setup`);
  const { error } = await supabase.from("contact_messages").update({ handled: true }).eq("id", id);
  if (error) logError("Mark contact message handled failed", error);
  revalidatePath(routes.admin);
  redirect(routes.admin);
}

export async function resolveReport(formData: FormData) {
  const { supabase } = await requireAdmin();
  const reportId = String(formData.get("reportId") ?? "");
  const action = String(formData.get("action") ?? "");
  const note = String(formData.get("note") ?? "").trim().slice(0, 500);
  if (!uuidPattern.test(reportId) || !["dismiss", "remove_listing", "suspend_user", "resolve"].includes(action)) redirect(`${routes.admin}?error=invalid`);
  const { error } = await supabase.rpc("admin_resolve_report", { p_report_id: reportId, p_action: action, p_note: note || null });
  if (error) {
    logError("Resolve report failed", error);
    redirect(`${routes.admin}?error=update`);
  }
  revalidatePath(routes.admin);
  redirect(`${routes.admin}?updated=1`);
}
