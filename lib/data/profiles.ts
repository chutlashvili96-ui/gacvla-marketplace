import "server-only";
import { createClient } from "@supabase/supabase-js";
import { logError } from "@/lib/log";

export interface PublicProfile {
  id: string;
  fullName: string;
  bio: string | null;
  city: string | null;
  memberSince: string;
  activeListings: number;
  avatarUrl: string | null;
}

/** Non-sensitive seller info through the get_public_profile() database function. */
export async function getPublicProfile(id: string): Promise<PublicProfile | null> {
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id)) return null;
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !anonKey) return null;
  const supabase = createClient(url, anonKey, { auth: { autoRefreshToken: false, persistSession: false } });
  const { data, error } = await supabase.rpc("get_public_profile", { p_user_id: id });
  if (error) {
    logError("Public profile query failed", error);
    return null;
  }
  const row = (data as Array<{ id: string; full_name: string | null; bio: string | null; city: string | null; member_since: string; active_listings: number; avatar_url?: string | null }> | null)?.[0];
  if (!row) return null;
  return { id: row.id, fullName: row.full_name || "მომხმარებელი", bio: row.bio, city: row.city, memberSince: row.member_since, activeListings: Number(row.active_listings), avatarUrl: row.avatar_url ?? null };
}
