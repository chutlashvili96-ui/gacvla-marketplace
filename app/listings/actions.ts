"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth/session";
import { getPlatformSettings } from "@/lib/platform-settings";
import { parseListingForm } from "@/lib/validation/listing";
import { routes } from "@/lib/routes";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { safeNextPath } from "@/lib/auth/redirects";
import { logError } from "@/lib/log";

const uuidPattern = /^[0-9a-f]{8}-[0-9a-f-]{27}$/i;

export async function updateListing(formData: FormData) {
  const user = await getCurrentUser();
  if (!user) redirect(routes.loginThen(routes.account));

  const listingId = String(formData.get("listingId") ?? "");
  if (!uuidPattern.test(listingId)) redirect(`${routes.account}?listing=invalid`);
  const supabase = await createSupabaseServerClient();
  if (!supabase) redirect(`${routes.account}?listing=unavailable`);

  const { data: existing, error: lookupError } = await supabase
    .from("listings").select("owner_id,status,removed_by_admin").eq("id", listingId)
    .maybeSingle<{ owner_id: string; status: string; removed_by_admin: boolean }>();
  if (lookupError || !existing || (existing.owner_id !== user.id && user.role !== "admin")) {
    redirect(`${routes.account}?listing=unavailable`);
  }
  // Reserved and finished listings are frozen for owners (also enforced by RLS, migration 0006).
  if (user.role !== "admin" && (["reserved", "sold", "removed"].includes(existing.status) || existing.removed_by_admin)) {
    redirect(`/listing/${listingId}/edit?error=locked`);
  }

  const parsed = parseListingForm(formData, await getPlatformSettings());
  if (!parsed.ok) redirect(`/listing/${listingId}/edit?error=invalid&field=${parsed.field}`);

  const { error } = await supabase.from("listings").update({
    ...parsed.value,
    updated_at: new Date().toISOString(),
  }).eq("id", listingId);

  if (error) {
    logError("Listing update failed", error);
    if (error.message?.includes("blocked_content")) redirect(`/listing/${listingId}/edit?error=blocked`);
    redirect(`/listing/${listingId}/edit?error=save`);
  }

  revalidatePath("/");
  revalidatePath("/account");
  revalidatePath(`/listing/${listingId}`);
  revalidatePath(routes.admin);
  revalidatePath(routes.adminUser(existing.owner_id));
  redirect(`/listing/${listingId}?updated=1`);
}

const ownerStatuses = ["active", "sold", "removed"] as const;
const adminStatuses = ["active", "sold", "removed", "expired", "draft"] as const;

/** Owner (or admin) changes a listing's status: given away/swapped, removed, reactivated. */
export async function changeListingStatus(formData: FormData) {
  const listingId = String(formData.get("listingId") ?? "");
  const status = String(formData.get("status") ?? "");
  const returnTo = safeNextPath(formData.get("returnTo"), listingId ? `/listing/${listingId}` : routes.account);
  const user = await getCurrentUser();
  if (!user) redirect(routes.loginThen(returnTo));
  if (!uuidPattern.test(listingId)) redirect(withParam(returnTo, "status", "invalid"));

  const asAdmin = user.role === "admin" && formData.get("asAdmin") === "1";
  const allowed: readonly string[] = asAdmin ? adminStatuses : ownerStatuses;
  if (!allowed.includes(status)) redirect(withParam(returnTo, "status", "invalid"));

  const supabase = await createSupabaseServerClient();
  if (!supabase) redirect(withParam(returnTo, "status", "error"));
  const { data: listing } = await supabase.from("listings").select("owner_id").eq("id", listingId).maybeSingle<{ owner_id: string }>();
  const { error } = await supabase.rpc(asAdmin ? "admin_set_listing_status" : "set_listing_status", {
    p_listing_id: listingId,
    p_status: status,
  });
  if (error) {
    logError("Listing status change failed", error, { listingId });
    redirect(withParam(returnTo, "status", error.code === "22023" ? "blocked" : "error"));
  }

  revalidatePath("/");
  revalidatePath(routes.account);
  revalidatePath(`/listing/${listingId}`);
  revalidatePath(routes.admin);
  if (listing?.owner_id) revalidatePath(routes.adminUser(listing.owner_id));
  // A deleted listing is gone for its owner, so do not send them back to its page.
  if (status === "removed" && !asAdmin) redirect(withParam(routes.account, "status", "deleted"));
  redirect(withParam(returnTo, "status", "updated"));
}

function withParam(path: string, key: string, value: string) {
  const url = new URL(path, "http://local");
  url.searchParams.set(key, value);
  return `${url.pathname}${url.search}`;
}
