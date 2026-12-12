"use client";

import Image from "next/image";
import { useEffect, useState } from "react";
import { ImagePlus, LoaderCircle, Trash2 } from "lucide-react";
import { toAiImages } from "@/lib/ai/client";
import type { PhotoVerdict } from "@/lib/ai/photocheck";
import { MAX_PHOTOS, photoSelectionError, uploadListingPhoto } from "@/lib/listing-photos";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";

interface ListingPhoto {
  id: string;
  path: string;
  url: string;
}

interface ListingImageManagerProps {
  listingId: string;
  /** When set, new photos are checked by the AI against the saved text before they are uploaded. */
  check?: { type: string; title: string; description: string };
}

/** Asks the AI whether the new photos fit the saved text. null = no answer (the upload then goes ahead). */
async function checkPhotos(files: File[], text: { type: string; title: string; description: string }): Promise<PhotoVerdict | null> {
  try {
    const images = await toAiImages(files.slice(0, 6));
    const res = await fetch("/api/ai/photo-check", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ images, ...text }) });
    const json = (await res.json().catch(() => ({}))) as { verdict?: PhotoVerdict };
    return res.ok && json.verdict ? json.verdict : null;
  } catch {
    return null;
  }
}

export function ListingImageManager({ listingId, check }: ListingImageManagerProps) {
  const [photos, setPhotos] = useState<ListingPhoto[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");

  useEffect(() => {
    let active = true;
    async function loadPhotos() {
      const supabase = createSupabaseBrowserClient();
      if (!supabase) {
        if (active) {
          setMessage("ფოტოების სერვისი ჯერ დაკავშირებული არ არის.");
          setLoading(false);
        }
        return;
      }
      const { data, error } = await supabase.from("listing_images")
        .select("id,storage_path")
        .eq("listing_id", listingId)
        .order("position", { ascending: true });
      if (!active) return;
      if (error) setMessage("ფოტოების სიის ჩატვირთვა ვერ მოხერხდა.");
      else setPhotos((data ?? []).map((photo) => ({
        id: photo.id,
        path: photo.storage_path,
        url: supabase.storage.from("listing-images").getPublicUrl(photo.storage_path).data.publicUrl,
      })));
      setLoading(false);
    }
    void loadPhotos();
    return () => { active = false; };
  }, [listingId]);

  async function uploadPhotos(files: FileList | null) {
    if (!files?.length) return;
    setMessage("");
    const selected = Array.from(files);
    const problem = photoSelectionError(photos.length, selected);
    if (problem) {
      setMessage(problem);
      return;
    }
    const supabase = createSupabaseBrowserClient();
    if (!supabase) {
      setMessage("Supabase ჯერ დაკავშირებული არ არის.");
      return;
    }

    setBusy(true);
    try {
      let toUpload = selected;
      let held = "";
      if (check) {
        setMessage("AI ამოწმებს ფოტოებს…");
        const verdict = await checkPhotos(selected, check);
        if (verdict?.action === "block") {
          toUpload = selected.filter((_, i) => !verdict.badImages.includes(i));
          held = verdict.message;
        }
      }
      if (toUpload.length === 0) {
        setMessage(`${held} ფოტო არ აიტვირთა.`);
        return;
      }
      let nextPosition = photos.length;
      for (const original of toUpload) {
        const { id, path } = await uploadListingPhoto(supabase, listingId, original, nextPosition++);
        setPhotos((current) => [...current, {
          id,
          path,
          url: supabase.storage.from("listing-images").getPublicUrl(path).data.publicUrl,
        }]);
      }
      setMessage(held ? `ნაწილი აიტვირთა. ${held} დანარჩენი ფოტო არ აიტვირთა.` : "ფოტოები დაემატა განცხადებას.");
    } catch (error) {
      console.error("Listing photo upload failed:", error instanceof Error ? error.message : "unknown error");
      setMessage("ფოტოს ატვირთვა ვერ მოხერხდა. გადაამოწმე Storage-ის მიგრაცია და სცადე თავიდან.");
    } finally {
      setBusy(false);
    }
  }

  async function removePhoto(photo: ListingPhoto) {
    const supabase = createSupabaseBrowserClient();
    if (!supabase) return;
    setBusy(true);
    setMessage("");
    try {
      const { error: rowError } = await supabase.from("listing_images").delete().eq("id", photo.id);
      if (rowError) throw rowError;
      const { error: storageError } = await supabase.storage.from("listing-images").remove([photo.path]);
      if (storageError) console.error("Listing photo object cleanup failed:", storageError.message);
      setPhotos((current) => current.filter((item) => item.id !== photo.id));
      setMessage("ფოტო წაიშალა.");
    } catch (error) {
      console.error("Listing photo delete failed:", error instanceof Error ? error.message : "unknown error");
      setMessage("ფოტოს წაშლა ვერ მოხერხდა.");
    } finally {
      setBusy(false);
    }
  }

  async function makeMain(photo: ListingPhoto) {
    const supabase = createSupabaseBrowserClient();
    if (!supabase) return;
    setBusy(true);
    setMessage("");
    try {
      const reordered = [photo, ...photos.filter((item) => item.id !== photo.id)];
      for (let index = 0; index < reordered.length; index++) {
        const { error } = await supabase.from("listing_images").update({ position: index }).eq("id", reordered[index].id);
        if (error) throw error;
      }
      setPhotos(reordered);
      setMessage("მთავარი ფოტო შეიცვალა.");
    } catch (error) {
      console.error("Listing photo reorder failed:", error instanceof Error ? error.message : "unknown error");
      setMessage("მთავარი ფოტოს შეცვლა ვერ მოხერხდა.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="rounded-2xl p-5 ring-1 ring-line sm:p-7" aria-labelledby="listing-photos-title">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h2 id="listing-photos-title" className="type-heading text-xl text-ink">განცხადების ფოტოები</h2>
          <p className="mt-1 text-sm text-slate">JPG, PNG ან WebP · ფოტო ავტომატურად დაპატარავდება · სულ 6 ფოტო · პირველი ფოტო მთავარია</p>
        </div>
        <label className={`inline-flex h-10 cursor-pointer items-center gap-2 rounded-full bg-saperavi px-4 text-sm font-semibold text-white hover:bg-saperavi-deep ${busy || loading || photos.length >= MAX_PHOTOS ? "pointer-events-none opacity-50" : ""}`}>
          {busy ? <LoaderCircle className="size-4 animate-spin" aria-hidden="true" /> : <ImagePlus className="size-4" aria-hidden="true" />}
          ფოტოს დამატება
          <input type="file" accept="image/jpeg,image/png,image/webp" multiple className="sr-only" disabled={busy || loading || photos.length >= MAX_PHOTOS} onChange={(event) => { void uploadPhotos(event.currentTarget.files); event.currentTarget.value = ""; }} />
        </label>
      </div>

      {message && <p className="mt-4 rounded-xl bg-mist px-4 py-3 text-sm text-ink-soft" role="status">{message}</p>}
      {loading ? <p className="mt-5 text-sm text-slate">ფოტოები იტვირთება…</p> : photos.length ? (
        <ul className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-3">
          {photos.map((photo, index) => <li key={photo.id} className="relative aspect-[4/3] overflow-hidden rounded-xl bg-mist ring-1 ring-line">
            <Image src={photo.url} alt="განცხადების ფოტო" fill sizes="(min-width: 640px) 30vw, 50vw" className="object-cover" />
            {index === 0 ? <span className="absolute left-2 top-2 rounded-full bg-saperavi px-2.5 py-1 text-xs font-semibold text-white">მთავარი</span> : <button type="button" disabled={busy} onClick={() => void makeMain(photo)} className="absolute bottom-2 left-2 rounded-full bg-white/95 px-2.5 py-1 text-xs font-semibold text-ink shadow hover:bg-white disabled:opacity-50">მთავარად არჩევა</button>}
            <button type="button" disabled={busy} onClick={() => void removePhoto(photo)} aria-label="ფოტოს წაშლა" className="absolute right-2 top-2 grid size-9 place-items-center rounded-full bg-white/95 text-sell shadow hover:bg-white disabled:opacity-50"><Trash2 className="size-4" aria-hidden="true" /></button>
          </li>)}
        </ul>
      ) : <p className="mt-5 rounded-xl bg-mist p-5 text-sm text-slate">ფოტო ჯერ არ არის დამატებული.</p>}
    </section>
  );
}
