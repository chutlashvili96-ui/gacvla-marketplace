import { timingSafeEqual } from "node:crypto";
import { NextResponse } from "next/server";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { logError } from "@/lib/log";

/**
 * Scheduled maintenance (Vercel Cron, see vercel.json; or call it from any scheduler).
 * Requires `Authorization: Bearer <CRON_SECRET>`.
 * pg_cron in the database does the same order release every 5 minutes when enabled;
 * this route is the fallback and runs the remaining housekeeping jobs.
 */
function authorized(request: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret) return false;
  const given = Buffer.from(request.headers.get("authorization") ?? "");
  const expected = Buffer.from(`Bearer ${secret}`);
  return given.length === expected.length && timingSafeEqual(given, expected);
}

export async function GET(request: Request) {
  if (!authorized(request)) return new NextResponse("Unauthorized", { status: 401 });
  const admin = createSupabaseAdminClient();
  if (!admin) return new NextResponse("Service role is not configured", { status: 503 });

  const result: Record<string, number | string> = {};
  const { data: releasedOrders, error: releaseError } = await admin.rpc("release_expired_orders");
  if (releaseError) {
    logError("Cron: release_expired_orders failed", releaseError);
    result.releasedOrders = "error";
  } else {
    result.releasedOrders = Number(releasedOrders ?? 0);
  }

  const { data: expired, error: expireError } = await admin.rpc("expire_old_listings", { p_days: 60 });
  if (expireError) {
    logError("Cron: expire_old_listings failed", expireError);
    result.expiredListings = "error";
  } else {
    result.expiredListings = Number(expired ?? 0);
  }

  result.purgedListings = await purgeRemovedListings(admin);

  return NextResponse.json(result);
}

/** Erases listings their owners deleted over 30 days ago: photo files first, then the rows. */
async function purgeRemovedListings(admin: NonNullable<ReturnType<typeof createSupabaseAdminClient>>) {
  const { data, error } = await admin.rpc("purgeable_listings", { p_limit: 100 });
  if (error) {
    logError("Cron: purgeable_listings failed", error);
    return "error";
  }
  const bucket = admin.storage.from("listing-images");
  const cleared: string[] = [];
  for (const id of (data ?? []) as string[]) {
    // Only the listing's own folder: a photo row may point anywhere, so rows are not trusted.
    const { data: files, error: listError } = await bucket.list(id, { limit: 1000 });
    const { error: removeError } = files?.length ? await bucket.remove(files.map((file) => `${id}/${file.name}`)) : { error: null };
    if (listError || removeError) logError("Cron: listing photos could not be removed", listError ?? removeError, { listingId: id });
    else cleared.push(id);
  }
  if (!cleared.length) return 0;
  const { data: purged, error: purgeError } = await admin.rpc("purge_removed_listings", { p_ids: cleared });
  if (purgeError) {
    logError("Cron: purge_removed_listings failed", purgeError);
    return "error";
  }
  return Number(purged ?? 0);
}
