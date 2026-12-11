import { createHash } from "node:crypto";
import { NextResponse } from "next/server";
import { AiError, generateJson } from "@/lib/ai/gemini";
import { chatSchema, chatSystemInstruction, parseChatAnswer, sanitizeChat } from "@/lib/ai/chat";
import { getPlatformSettings } from "@/lib/platform-settings";
import { createSupabaseAdminClient, missingAdminEnv } from "@/lib/supabase/admin";

export const maxDuration = 30;
const MAX_BODY_BYTES = 12_000;

const fail = (error: string, status: number, detail?: string) => NextResponse.json({ error, detail }, { status, headers: { "Cache-Control": "no-store" } });

/** Answers one chat message. Works for signed-out visitors too (the bot helps with registration). */
export async function POST(request: Request) {
  if (Number(request.headers.get("content-length") ?? 0) > MAX_BODY_BYTES) return fail("bad_input", 413);
  const body = (await request.json().catch(() => null)) as { messages?: unknown } | null;
  const messages = sanitizeChat(body?.messages);
  if (!messages) return fail("bad_input", 400);
  if (!process.env.GEMINI_API_KEY) return fail("not_configured", 503);

  // Anonymous key: a salted hash of IP + browser, never stored in readable form.
  const ip = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "";
  const visitor = createHash("sha256")
    .update(`chat|${ip}|${request.headers.get("user-agent") ?? ""}|${process.env.GEMINI_API_KEY.slice(-6)}`)
    .digest("hex")
    .slice(0, 40);

  // Quota functions are executable by the server only (service role), so users cannot refund or burn quota through the REST API.
  const supabase = createSupabaseAdminClient();
  if (!supabase) return fail("failed", 503, missingAdminEnv());
  const { data: quota, error: quotaError } = await supabase.rpc("ai_chat_take_quota", { p_visitor: visitor });
  if (quotaError) return fail("failed", 503, "quota_rpc");
  if (quota === "user_limit" || quota === "global_limit") return fail(quota, 429);

  try {
    const settings = await getPlatformSettings();
    const text = await generateJson({
      system: chatSystemInstruction(settings.paymentsEnabled),
      schema: chatSchema,
      maxOutputTokens: 2048,
      fast: true,
      parts: [{ text: messages.map((m) => `${m.role === "user" ? "მომხმარებელი" : "ასისტენტი"}: ${m.text}`).join("\n") + "\nასისტენტი:" }],
    });
    const answer = parseChatAnswer(text);
    if (!answer) throw new AiError("failed", "parse");
    return NextResponse.json(answer, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    await supabase.rpc("ai_chat_refund_quota", { p_visitor: visitor });
    const code = error instanceof AiError ? error.code : "failed";
    return fail(code, code === "quota" ? 429 : code === "timeout" ? 504 : 502, error instanceof AiError ? error.detail : undefined);
  }
}
