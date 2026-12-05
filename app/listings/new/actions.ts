"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth/session";
import { routes } from "@/lib/routes";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { getPlatformSettings } from "@/lib/platform-settings";
import { parseListingForm } from "@/lib/validation/listing";
import { logError } from "@/lib/log";

export async function createListing(formData: FormData) {
  const user = await getCurrentUser();
  if (!user) redirect(routes.loginThen(routes.newListing));

  const parsed = parseListingForm(formData, await getPlatformSettings());
  if (!parsed.ok) redirect(`${routes.newListing}?error=invalid&field=${parsed.field}`);

  const supabase = await createSupabaseServerClient();
  if (!supabase) redirect(`${routes.newListing}?error=setup`);
  const { data, error } = await supabase.from("listings")
    .insert({ ...parsed.value, owner_id: user.id, status: "active" })
    .select("id").single();
  if (error || !data?.id) {
    logError("Listing creation failed", error);
    if (error?.message?.includes("blocked_content")) redirect(`${routes.newListing}?error=blocked`);
    if (error?.message?.includes("rate_limited")) redirect(`${routes.newListing}?error=limit`);
    redirect(`${routes.newListing}?error=save`);
  }
  revalidatePath("/");
  revalidatePath(routes.account);
  redirect(`${routes.editListing(data.id)}?created=1`);
}
