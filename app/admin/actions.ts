"use server";

import { revalidatePath } from "next/cache";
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
