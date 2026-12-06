import { createHash } from "node:crypto";
import { NextResponse } from "next/server";
import { createSupabaseServerClient } from "@/lib/supabase/server";

const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function POST(request: Request) {
  const body = (await request.json().catch(() => null)) as { listingId?: unknown } | null;
  if (!body || typeof body.listingId !== "string" || !uuid.test(body.listingId)) {
    return NextResponse.json({ error: "invalid" }, { status: 400 });
  }
  const supabase = await createSupabaseServerClient();
  // Best effort: the function ignores owners' own views and non-active listings.
  // Visitors are told apart by a hash (never the raw address); signed-in users by their account (in the database).
  const ip = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "";
  const viewer = createHash("sha256").update(`${ip}|${request.headers.get("user-agent") ?? ""}`).digest("hex").slice(0, 32);
  if (supabase) await supabase.rpc("increment_listing_view", { p_listing_id: body.listingId, p_viewer: viewer });
  return new NextResponse(null, { status: 204 });
}
