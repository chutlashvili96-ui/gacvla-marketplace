import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth/session";
import { AiError, generateJson } from "@/lib/ai/gemini";
import { AI_MAX_CHECK_IMAGES, validateAiImages } from "@/lib/ai/images";
import { checkPrompt, checkSchema, checkSystemInstruction, cleanListingText, parseVerdict } from "@/lib/ai/photocheck";
import { createSupabaseAdminClient, missingAdminEnv } from "@/lib/supabase/admin";

export const maxDuration = 30;
const MAX_BODY_BYTES = 6_000_000;
const types = new Set(["sell", "exchange", "free", "wanted"]);

const fail = (error: string, status: number, detail?: string) => NextResponse.json({ error, detail }, { status, headers: { "Cache-Control": "no-store" } });

/** Checks the photos against the written listing and for prohibited content. Only runs after the user picked photos or presses publish. */
export async function POST(request: Request) {
  const user = await getCurrentUser();
  if (!user) return fail("login", 401);
  if (user.isSuspended) return fail("suspended", 403);
  if (Number(request.headers.get("content-length") ?? 0) > MAX_BODY_BYTES) return fail("bad_input", 413);
  const body = (await request.json().catch(() => null)) as Record<string, unknown> | null;
  if (!body) return fail("bad_input", 400);

  const checked = validateAiImages(body.images, AI_MAX_CHECK_IMAGES);
  const type = String(body.type);
  if (!checked.ok || !types.has(type)) return fail("bad_input", 400);
  if (!process.env.GEMINI_API_KEY) return fail("not_configured", 503);

  const supabase = createSupabaseAdminClient();
  if (!supabase) return fail("failed", 503, missingAdminEnv());
  const { data: quota, error: quotaError } = await supabase.rpc("ai_take_quota_for", { p_user: user.id, p_kind: "moderation" });
  if (quotaError) return fail("failed", 503, "quota_rpc");
  if (quota === "user_limit" || quota === "global_limit") return fail(quota, 429);

  try {
    const text = await generateJson({
      fast: true,
      system: checkSystemInstruction(),
      schema: checkSchema,
      maxOutputTokens: 4096,
      parts: [
        ...checked.images.map((img) => ({ inlineData: { mimeType: img.mime, data: img.data } })),
        { text: checkPrompt({ type, title: cleanListingText(body.title, 150), description: cleanListingText(body.description, 1500), photos: checked.images.length }) },
      ],
    });
    const verdict = parseVerdict(text, checked.images.length);
    if (!verdict) throw new AiError("failed", "parse");
    return NextResponse.json({ verdict }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    await supabase.rpc("ai_refund_quota_for", { p_user: user.id, p_kind: "moderation" });
    const code = error instanceof AiError ? error.code : "failed";
    return fail(code, code === "quota" ? 429 : code === "timeout" ? 504 : 502, error instanceof AiError ? error.detail : undefined);
  }
}
