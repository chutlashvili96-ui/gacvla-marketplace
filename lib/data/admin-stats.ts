import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";

/** Headline numbers for the admin page. A missing number (null) is shown as a dash. */
export async function getAdminStats(supabase: SupabaseClient): Promise<Array<[string, number | null]>> {
  const dayAgo = new Date(Date.now() - 24 * 3600 * 1000).toISOString();
  const weekAgo = new Date(Date.now() - 7 * 24 * 3600 * 1000).toISOString();
  const listings = () => supabase.from("listings").select("id", { count: "exact", head: true });
  const [active, today, week, free, exchange] = await Promise.all([
    listings().eq("status", "active"),
    listings().gte("created_at", dayAgo),
    listings().gte("created_at", weekAgo),
    listings().eq("status", "active").eq("type", "free"),
    listings().eq("status", "active").eq("type", "exchange"),
  ]);
  const { data: extra } = await supabase.rpc("admin_stats");
  const e = (Array.isArray(extra) ? extra[0] : null) as Record<string, number | string> | null;
  const n = (key: string) => (e ? Number(e[key]) : null);
  return [
    ["აქტიური განცხადება", active.count], ["მათ შორის გაჩუქება", free.count], ["მათ შორის გაცვლა", exchange.count],
    ["ახალი 24 საათში", today.count], ["ახალი 7 დღეში", week.count],
    ["მომხმარებელი სულ", n("users_total")], ["ახალი მომხმარებელი 7 დღეში", n("users_7d")],
    ["დასრულებული გარიგება", n("deals_completed")], ["მიმდინარე გარიგება", n("deals_open")],
    ["ახალი მიმოწერა 7 დღეში", n("conversations_7d")], ["შეფასებები", n("ratings_total")],
  ];
}
