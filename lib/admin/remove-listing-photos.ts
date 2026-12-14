import type { SupabaseClient } from "@supabase/supabase-js";

/**
 * Removes the photo files of deleted listings. Only each listing's own folder is touched: stored paths
 * in listing_images are written by users and could point at another listing's file.
 * Returns false when some files could not be removed.
 */
export async function removeListingPhotos(supabase: SupabaseClient, listingIds: string[]): Promise<boolean> {
  const bucket = supabase.storage.from("listing-images");
  let complete = true;
  for (const id of listingIds) {
    const { data, error } = await bucket.list(id, { limit: 1000 });
    if (error) { complete = false; continue; }
    if (!data.length) continue;
    const { error: removeError } = await bucket.remove(data.map((file) => `${id}/${file.name}`));
    if (removeError) complete = false;
  }
  return complete;
}
