import { resizeImage } from "@/lib/image-resize";

export async function toBase64(file: File): Promise<string> {
  const bytes = new Uint8Array(await file.arrayBuffer());
  let binary = "";
  for (let i = 0; i < bytes.length; i += 0x8000) binary += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(binary);
}

/** Small copies of the photos for the AI routes. The originals are never touched. */
export async function toAiImages(files: File[], maxSide = 768): Promise<{ mime: string; data: string }[]> {
  const out: { mime: string; data: string }[] = [];
  for (const f of files) {
    const small = await resizeImage(f, maxSide, 0.8);
    out.push({ mime: small.type, data: await toBase64(small) });
  }
  return out;
}
