import { NextResponse } from "next/server";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { logError } from "@/lib/log";

const noStore = { headers: { "Cache-Control": "private, no-store" } };
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

async function currentUserId() {
  const supabase = await createSupabaseServerClient();
  if (!supabase) return { supabase: null, userId: null };
  const { data } = await supabase.auth.getClaims();
  return { supabase, userId: (data?.claims?.sub as string | undefined) ?? null };
}

/** The signed-in user's saved listing ids. Signed-out visitors get signedIn:false. */
export async function GET() {
  const { supabase, userId } = await currentUserId();
  if (!supabase || !userId) return NextResponse.json({ signedIn: false, ids: [] }, noStore);
  const { data, error } = await supabase.from("favorites").select("listing_id").limit(500);
  if (error) {
    logError("Favorites list failed", error);
    return NextResponse.json({ signedIn: true, ids: [] }, noStore);
  }
  return NextResponse.json({ signedIn: true, ids: (data ?? []).map((r) => r.listing_id) }, noStore);
}

/** Body: { listingId, saved }. Idempotent add / remove. */
export async function POST(request: Request) {
  const { supabase, userId } = await currentUserId();
  if (!supabase || !userId) return NextResponse.json({ error: "unauthorized" }, { status: 401, ...noStore });
  const body = (await request.json().catch(() => null)) as { listingId?: unknown; saved?: unknown } | null;
  if (!body || typeof body.listingId !== "string" || !uuid.test(body.listingId) || typeof body.saved !== "boolean") {
    return NextResponse.json({ error: "invalid" }, { status: 400, ...noStore });
  }
  const { error } = body.saved
    ? await supabase.from("favorites").upsert({ user_id: userId, listing_id: body.listingId }, { onConflict: "user_id,listing_id", ignoreDuplicates: true })
    : await supabase.from("favorites").delete().eq("user_id", userId).eq("listing_id", body.listingId);
  if (error) {
    logError("Favorite toggle failed", error);
    return NextResponse.json({ error: "failed" }, { status: 500, ...noStore });
  }
  return NextResponse.json({ ok: true }, noStore);
}
