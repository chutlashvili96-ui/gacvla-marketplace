"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { parseRegisterFilters, registerQuery } from "@/lib/admin/listing-register";
import { removeListingPhotos } from "@/lib/admin/remove-listing-photos";
import { getCurrentUser } from "@/lib/auth/session";
import { logError } from "@/lib/log";
import { routes } from "@/lib/routes";
import { createSupabaseServerClient } from "@/lib/supabase/server";

const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Permanently deletes the ticked listings. admin_delete_listings() itself refuses non-admins. */
export async function deleteListings(formData: FormData) {
  const user = await getCurrentUser();
  if (!user) redirect(routes.loginThen(routes.adminListings));
  if (user.role !== "admin") redirect(routes.account);

  // Go back to the same filtered page.
  const { filters, page } = parseRegisterFilters(Object.fromEntries(new URLSearchParams(String(formData.get("returnQuery") ?? ""))));
  const back = (result: Record<string, string>) => {
    const query = new URLSearchParams(registerQuery(filters, page));
    for (const [key, value] of Object.entries(result)) query.set(key, value);
    return `${routes.adminListings}?${query}`;
  };

  const ids = formData.getAll("ids").map(String).filter((id) => uuidPattern.test(id));
  if (!ids.length || ids.length > 100) redirect(back({ failed: "1" }));
  const supabase = await createSupabaseServerClient();
  if (!supabase) redirect(back({ failed: "1" }));

  const { data, error } = await supabase.rpc("admin_delete_listings", { p_ids: ids });
  if (error) {
    logError("Admin listing delete failed", error);
    redirect(back({ failed: "1" }));
  }
  const rows = (data ?? []) as Array<{ deleted_id: string; kept_for_orders: boolean }>;
  const deleted = rows.filter((r) => !r.kept_for_orders).map((r) => r.deleted_id);
  const photosRemoved = await removeListingPhotos(supabase, deleted);
  if (!photosRemoved) logError("Some photo files of deleted listings remain in storage", { count: deleted.length });

  revalidatePath("/", "layout");
  redirect(back({
    deleted: String(deleted.length),
    ...(rows.length > deleted.length ? { kept: String(rows.length - deleted.length) } : {}),
    ...(photosRemoved ? {} : { photos: "left" }),
  }));
}

/** Pins a listing for 7, 14, 30 or 60 days, or removes the pin. admin_pin_listing() itself refuses non-admins. */
export async function setListingPin(formData: FormData) {
  let listingId = String(formData.get("listingId") ?? "");
  // Cards in lists send the page they were on; only same-site paths are accepted.
  const back = String(formData.get("returnTo") ?? "");
  const safeBack = back.startsWith("/") && !back.startsWith("//") && !back.includes("\\") && !/[\u0000-\u001f]/.test(back) ? back : "";
  const returnTo = safeBack || routes.listing(uuidPattern.test(listingId) ? listingId : "");
  const withPin = (value: string) => `${returnTo}${returnTo.includes("?") ? "&" : "?"}pin=${value}`;
  const user = await getCurrentUser();
  if (!user) redirect(routes.loginThen(returnTo));
  if (user.role !== "admin") redirect(routes.account);
  // The admin panel can name a listing by its public number instead of its id.
  const listingNo = String(formData.get("listingNo") ?? "").trim();
  if (!uuidPattern.test(listingId) && /^\d{1,12}$/.test(listingNo)) {
    const lookup = await createSupabaseServerClient();
    const { data: found } = lookup ? await lookup.from("listings").select("id").eq("listing_no", Number(listingNo)).maybeSingle() : { data: null };
    if (!found) redirect(withPin("notfound"));
    listingId = String((found as { id: string }).id);
  }
  if (!uuidPattern.test(listingId)) redirect(routes.adminListings);

  const unpin = formData.get("unpin") === "1";
  const days = Number(formData.get("days"));
  if (!unpin && ![7, 14, 30, 60].includes(days)) redirect(withPin("invalid"));
  const supabase = await createSupabaseServerClient();
  if (!supabase) redirect(withPin("error"));

  const { error } = unpin
    ? await supabase.rpc("admin_unpin_listing", { p_listing_id: listingId })
    : await supabase.rpc("admin_pin_listing", { p_listing_id: listingId, p_days: days });
  if (error) {
    logError("Listing pin change failed", error, { listingId });
    redirect(withPin(error.code === "22023" ? "inactive" : "error"));
  }

  revalidatePath("/", "layout");
  redirect(withPin(unpin ? "removed" : "pinned"));
}
