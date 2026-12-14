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
