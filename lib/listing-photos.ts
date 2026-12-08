import type { SupabaseClient } from "@supabase/supabase-js";
import { resizeImage } from "@/lib/image-resize";

export const MAX_PHOTOS = 6;
export const MAX_FILE_SIZE = 30 * 1024 * 1024; // originals are shrunk in the browser before upload
export const ACCEPTED_PHOTO_TYPES = new Set(["image/jpeg", "image/png", "image/webp"]);

/** Checks the picked files; returns an error text or null. */
export function photoSelectionError(existing: number, picked: File[]): string | null {
  if (existing + picked.length > MAX_PHOTOS) return `ერთ განცხადებაზე მაქსიმუმ ${MAX_PHOTOS} ფოტოს დამატება შეიძლება.`;
  if (picked.some((f) => !ACCEPTED_PHOTO_TYPES.has(f.type) || f.size > MAX_FILE_SIZE)) return "აირჩიე JPG, PNG ან WebP ფოტო; თითოეული მაქსიმუმ 30 MB.";
  return null;
}

/** Shrinks one photo, stores it and records it for the listing. Returns the new row id and storage path. */
export async function uploadListingPhoto(supabase: SupabaseClient, listingId: string, original: File, position: number) {
  const file = await resizeImage(original);
  const extension = file.type === "image/jpeg" ? "jpg" : file.type === "image/png" ? "png" : "webp";
  const path = `${listingId}/${crypto.randomUUID()}.${extension}`;
  const { error: uploadError } = await supabase.storage.from("listing-images").upload(path, file, {
    cacheControl: "31536000",
    contentType: file.type,
    upsert: false,
  });
  if (uploadError) throw uploadError;
  const { data, error: rowError } = await supabase.from("listing_images").insert({ listing_id: listingId, storage_path: path, position }).select("id").single();
  if (rowError || !data) {
    await supabase.storage.from("listing-images").remove([path]);
    throw rowError ?? new Error("Photo record could not be saved");
  }
  return { id: data.id as string, path };
}
