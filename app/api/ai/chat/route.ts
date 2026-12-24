import { createHash } from "node:crypto";
import { NextResponse } from "next/server";
import { AiError, generateJson } from "@/lib/ai/gemini";
import { anonymizeQuestion, KNOWLEDGE_MAX_ENTRIES, questionKey, type KnowledgeEntry } from "@/lib/ai/knowledge";
import { CHAT_LISTING_COUNT, chatSchema, chatSearchHref, chatSystemInstruction, parseChatAnswer, sanitizeChat, type ChatListing, type ChatSearch } from "@/lib/ai/chat";
import { getCurrentUser } from "@/lib/auth/session";
import { searchListings } from "@/lib/data/listings";
import { cities } from "@/lib/data/locations";
import { formatListingPrice } from "@/lib/format";
import { getSiteDictionary } from "@/lib/i18n/site";
import { getPlatformSettings } from "@/lib/platform-settings";
import { createSupabaseAdminClient, missingAdminEnv } from "@/lib/supabase/admin";
import type { Listing } from "@/lib/types";

export const maxDuration = 30;
// 16 messages of up to 1400 characters (3 bytes each in Georgian), with room to spare.
const MAX_BODY_BYTES = 80_000;

const fail = (error: string, status: number, detail?: string) => NextResponse.json({ error, detail }, { status, headers: { "Cache-Control": "no-store" } });

/** Runs the search the model asked for. Public data only; never throws (a failed search just shows no cards). */
async function findListings(search: ChatSearch, settings: Awaited<ReturnType<typeof getPlatformSettings>>): Promise<ChatListing[]> {
  try {
    const t = getSiteDictionary(settings);
    const base = {
      q: search.q || undefined,
      city: search.city ?? undefined,
      district: search.district ?? undefined,
      sort: search.q ? ("relevance" as const) : ("new" as const),
      page: 1,
    };
    const run = async (extra: { type?: Listing["type"]; category?: Listing["category"] }) => (await searchListings({ ...base, ...extra })).items;
    const type = (search.type as Listing["type"] | null) ?? undefined;
    const category = (search.category as Listing["category"] | null) ?? undefined;
    // The model's category and type are guesses: with a keyword they only narrow the search, so they are tried first and dropped if nothing is found.
    let items = await run({ type, category });
    if (items.length === 0 && search.q && (type || category)) items = await run({});
    return items.slice(0, CHAT_LISTING_COUNT).map((l) => ({
      id: l.id,
      title: l.title.slice(0, 80),
      meta: [formatListingPrice(l, t), cities.find((c) => c.slug === l.location.citySlug)?.name].filter(Boolean).join(" · "),
      image: l.images[0] ?? null,
    }));
  } catch {
    return [];
  }
}

type AdminClient = NonNullable<ReturnType<typeof createSupabaseAdminClient>>;

/** Answers an administrator wrote or approved. Empty on any problem (e.g. before migration 0034): the chat still works. */
async function loadKnowledge(supabase: AdminClient): Promise<KnowledgeEntry[]> {
  try {
    const { data, error } = await supabase.from("ai_knowledge").select("question,answer").eq("active", true).order("updated_at", { ascending: false }).limit(KNOWLEDGE_MAX_ENTRIES);
    return error ? [] : ((data ?? []) as KnowledgeEntry[]);
  } catch {
    return [];
  }
}

/** Saves the question without personal details (see anonymizeQuestion); failures are ignored. */
async function logQuestion(supabase: AdminClient, text: string): Promise<void> {
  try {
    const question = anonymizeQuestion(text);
    if (question) await supabase.rpc("ai_log_question", { p_key: questionKey(question), p_question: question });
  } catch {
    /* statistics are optional */
  }
}

/** Answers one chat message. Works for signed-out visitors too (the bot helps with registration). */
export async function POST(request: Request) {
  if (Number(request.headers.get("content-length") ?? 0) > MAX_BODY_BYTES) return fail("bad_input", 413);
  const body = (await request.json().catch(() => null)) as { messages?: unknown } | null;
  const messages = sanitizeChat(body?.messages);
  if (!messages) return fail("bad_input", 400);
  if (!process.env.GEMINI_API_KEY) return fail("not_configured", 503);

  // Only "signed in or not" reaches the model, never a name or an e-mail.
  const user = await getCurrentUser();

  // Quota key: a signed-in user is counted by account (changing the browser does not give a fresh allowance);
  // a visitor by a salted hash of IP + browser, never stored in readable form.
  const ip = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "";
  const visitor = createHash("sha256")
    .update(user ? `chat|user|${user.id}|${process.env.GEMINI_API_KEY.slice(-6)}` : `chat|${ip}|${request.headers.get("user-agent") ?? ""}|${process.env.GEMINI_API_KEY.slice(-6)}`)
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
    const knowledge = await loadKnowledge(supabase);
    const text = await generateJson({
      system: chatSystemInstruction(settings.paymentsEnabled, Boolean(user), knowledge),
      schema: chatSchema,
      maxOutputTokens: 3072,
      // The light, fast model answers first (the stronger one is the fallback): the stronger model first made the chat feel slow.
      fast: true,
      parts: [{ text: messages.map((m) => `${m.role === "user" ? "მომხმარებელი" : "ასისტენტი"}: ${m.text}`).join("\n") + "\nასისტენტი:" }],
    });
    const answer = parseChatAnswer(text);
    if (!answer) throw new AiError("failed", "parse");

    let reply = answer.reply;
    let listings: ChatListing[] = [];
    let searchLink: { href: string; label: string } | null = null;
    if (answer.search) {
      listings = await findListings(answer.search, settings);
      searchLink = { href: chatSearchHref(answer.search), label: listings.length ? "ყველა შედეგი" : "ძებნა" };
      if (listings.length === 0) reply = `${reply}\n\nამ მომენტში შესაბამისი განცხადება ვერ ვიპოვე. სცადე სხვა სიტყვებით ან ნახე ძებნის გვერდი.`;
    }
    const links = searchLink ? [searchLink, ...answer.links.filter((l) => l.href !== "/search")].slice(0, 3) : answer.links;
    // Remember the (anonymised) question so an administrator can answer the common ones. Never blocks or fails the reply.
    await logQuestion(supabase, messages[messages.length - 1].text);
    return NextResponse.json({ reply, links, listings }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    await supabase.rpc("ai_chat_refund_quota", { p_visitor: visitor });
    const code = error instanceof AiError ? error.code : "failed";
    return fail(code, code === "quota" ? 429 : code === "timeout" ? 504 : 502, error instanceof AiError ? error.detail : undefined);
  }
}
