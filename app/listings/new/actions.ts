"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { flashAnalyticsEvent } from "@/lib/analytics/flash";
import { getCurrentUser } from "@/lib/auth/session";
import { routes } from "@/lib/routes";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { getPlatformSettings } from "@/lib/platform-settings";
import { parseListingForm, type ListingFieldError } from "@/lib/validation/listing";
import { createListingErrorMessage } from "@/lib/listing-errors";
import { logError } from "@/lib/log";

type CreateResult = { ok: true; id: string } | { ok: false; error: string; field?: ListingFieldError | null };

async function insertListing(formData: FormData): Promise<CreateResult> {
  const user = await getCurrentUser();
  if (!user) return { ok: false, error: "login" };

  const parsed = parseListingForm(formData, await getPlatformSettings());
  if (!parsed.ok) return { ok: false, error: "invalid", field: parsed.field };

  const supabase = await createSupabaseServerClient();
  if (!supabase) return { ok: false, error: "setup" };
  const { data, error } = await supabase.from("listings")
    .insert({ ...parsed.value, owner_id: user.id, status: "active" })
    .select("id").single();
  if (error || !data?.id) {
    logError("Listing creation failed", error);
    if (error?.message?.includes("blocked_content")) return { ok: false, error: "blocked" };
    if (error?.message?.includes("rate_limited")) return { ok: false, error: "limit" };
    return { ok: false, error: "save" };
  }
  revalidatePath("/");
  revalidatePath(routes.account);
  return { ok: true, id: data.id };
}

/** Plain form post (works without JavaScript): create, then open the edit page to add photos. */
export async function createListing(formData: FormData) {
  const result = await insertListing(formData);
  if (result.ok) {
    await flashAnalyticsEvent("listing_created");
    redirect(`${routes.editListing(result.id)}?created=1`);
  }
  if (result.error === "login") redirect(routes.loginThen(routes.newListing));
  redirect(`${routes.newListing}?error=${result.error}${result.field ? `&field=${result.field}` : ""}`);
}

/** Used by the step-by-step form: returns the new id so the browser can upload photos next. */
export async function createListingForWizard(formData: FormData): Promise<{ ok: true; id: string } | { ok: false; message: string }> {
  const result = await insertListing(formData);
  return result.ok ? result : { ok: false, message: createListingErrorMessage(result.error, result.field) };
}
