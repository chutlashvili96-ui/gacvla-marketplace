/** Checks the photos the browser sends to the AI route. Pure, so it is easy to test. */
export const AI_MAX_IMAGES = 3;
export const AI_MAX_IMAGE_BASE64 = 1_200_000; // ~900 KB each; the browser sends ~768 px JPEGs
export const AI_MAX_TOTAL_BASE64 = 3_400_000;
export const AI_MAX_CHECK_IMAGES = 6;

export interface AiImageInput { mime: string; data: string }

const BASE64 = /^[A-Za-z0-9+/]+={0,2}$/;

/** Looks at the first bytes of the file, so a wrong "mime" label cannot slip through. */
export function sniffImageType(base64: string): "image/jpeg" | "image/png" | "image/webp" | null {
  let head: Uint8Array;
  try { head = Uint8Array.from(Buffer.from(base64.slice(0, 40), "base64")); } catch { return null; }
  if (head[0] === 0xff && head[1] === 0xd8 && head[2] === 0xff) return "image/jpeg";
  if (head[0] === 0x89 && head[1] === 0x50 && head[2] === 0x4e && head[3] === 0x47) return "image/png";
  if (head[0] === 0x52 && head[1] === 0x49 && head[2] === 0x46 && head[3] === 0x46 && head[8] === 0x57 && head[9] === 0x45 && head[10] === 0x42 && head[11] === 0x50) return "image/webp";
  return null;
}

export function validateAiImages(input: unknown, maxImages = AI_MAX_IMAGES): { ok: true; images: { mime: string; data: string }[] } | { ok: false } {
  if (!Array.isArray(input) || input.length < 1 || input.length > maxImages) return { ok: false };
  let total = 0;
  const images: { mime: string; data: string }[] = [];
  for (const item of input) {
    if (!item || typeof item !== "object") return { ok: false };
    const { data } = item as Record<string, unknown>;
    if (typeof data !== "string" || data.length < 100 || data.length > AI_MAX_IMAGE_BASE64 || !BASE64.test(data)) return { ok: false };
    total += data.length;
    if (total > AI_MAX_TOTAL_BASE64) return { ok: false };
    const mime = sniffImageType(data);
    if (!mime) return { ok: false };
    images.push({ mime, data });
  }
  return { ok: true, images };
}
