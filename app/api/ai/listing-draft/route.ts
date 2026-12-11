import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth/session";
import { AiError, generateJson } from "@/lib/ai/gemini";
import { cleanNote, draftSchema, parseDraft, systemInstruction, userPrompt } from "@/lib/ai/draft";
import { validateAiImages } from "@/lib/ai/images";
import { defaultLocale, getDictionary } from "@/lib/i18n";
import { getPlatformSettings, visibleCategories } from "@/lib/platform-settings";
import { createSupabaseAdminClient, missingAdminEnv } from "@/lib/supabase/admin";
import type { ListingType } from "@/lib/types";

export const maxDuration = 30;

const MAX_BODY_BYTES = 4_000_000;
const listingTypes: ListingType[] = ["sell", "exchange", "free", "wanted"];

const fail = (error: string, status: number, detail?: string) => NextResponse.json({ error, detail }, { status, headers: { "Cache-Control": "no-store" } });

/** Suggests a category, title and description from photos. Only runs when the user presses the button. */
export async function POST(request: Request) {
  const user = await getCurrentUser();
  if (!user) return fail("login", 401);
  if (user.isSuspended) return fail("suspended", 403);

  const length = Number(request.headers.get("content-length") ?? 0);
  if (length > MAX_BODY_BYTES) return fail("bad_input", 413);
  const body = (await request.json().catch(() => null)) as Record<string, unknown> | null;
  if (!body) return fail("bad_input", 400);

  const checked = validateAiImages(body.images);
  const type = body.type as ListingType;
  if (!checked.ok || !listingTypes.includes(type)) return fail("bad_input", 400);

  const settings = await getPlatformSettings();
  if (!settings.enabledListingTypes.includes(type)) return fail("bad_input", 400);
  const names = getDictionary(defaultLocale).categories;
  const categories = visibleCategories(settings).map(({ slug }) => ({ slug: String(slug), name: names[slug] }));
  const includePrice = settings.paymentsEnabled && type === "sell";

  if (!process.env.GEMINI_API_KEY) return fail("not_configured", 503);

  // Reserve a try before spending Gemini quota; the database enforces the per-user and shared daily limits.
  const supabase = createSupabaseAdminClient();
  if (!supabase) return fail("failed", 503, missingAdminEnv());
  const { data: quota, error: quotaError } = await supabase.rpc("ai_take_quota_for", { p_user: user.id, p_kind: "listing_draft" });
  if (quotaError) return fail("failed", 503, "quota_rpc");
  if (quota === "user_limit" || quota === "global_limit") return fail(quota, 429);

  try {
    const text = await generateJson({
      fast: true,
      system: systemInstruction(),
      schema: draftSchema,
      parts: [
        ...checked.images.map((img) => ({ inlineData: { mimeType: img.mime, data: img.data } })),
        { text: userPrompt({ type, categories, note: cleanNote(body.note), includePrice }) },
      ],
    });
    const draft = parseDraft(text, categories.map((c) => c.slug), includePrice);
    if (!draft) throw new AiError("failed", "parse");
    return NextResponse.json({ draft }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    // Gemini failed, not the user: give the try back.
    await supabase.rpc("ai_refund_quota_for", { p_user: user.id, p_kind: "listing_draft" });
    const code = error instanceof AiError ? error.code : "failed";
    return fail(code, code === "quota" ? 429 : code === "timeout" ? 504 : 502, error instanceof AiError ? error.detail : undefined);
  }
}
