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
