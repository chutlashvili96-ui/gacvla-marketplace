import "server-only";
import { createSupabaseServerClient } from "@/lib/supabase/server";

/** The signed-in user as the app needs it — never the raw auth object. */
export interface CurrentUser {
  id: string;
  email: string;
  fullName: string;
  phone: string | null;
  city: string | null;
  district: string | null;
  bio: string | null;
  avatarUrl: string | null;
  whatsappEnabled: boolean;
  telegramEnabled: boolean;
  telegramUsername: string | null;
  createdAt: string | null;
  role: "user" | "admin";
  isSuspended: boolean;
}

interface ProfileRow {
  id: string;
  full_name: string | null;
  email: string | null;
  phone: string | null;
  city: string | null;
  district: string | null;
  bio: string | null;
  avatar_url: string | null;
  whatsapp_enabled: boolean | null;
  telegram_enabled: boolean | null;
  telegram_username: string | null;
  created_at: string | null;
  role: string | null;
  is_suspended: boolean | null;
}

/**
 * Data access layer: the one place that reads the session.
 * Returns null for visitors who are not signed in, or when Supabase is not
 * configured. Reads cookies, so callers must render inside <Suspense>.
 */
export async function getCurrentUser(): Promise<CurrentUser | null> {
  const supabase = await createSupabaseServerClient();
  if (!supabase) return null;

  // getClaims() verifies the JWT; never trust getSession() on the server.
  const { data: claimsData, error: claimsError } = await supabase.auth.getClaims();
  const userId = claimsData?.claims?.sub;
  if (claimsError || !userId) return null;

  const { data: profile } = await supabase
    .from("profiles")
    .select("id, full_name, email, phone, city, district, bio, avatar_url, whatsapp_enabled, telegram_enabled, telegram_username, created_at, role, is_suspended")
    .eq("id", userId)
    .maybeSingle<ProfileRow>();

  if (profile?.is_suspended) return null;

  const email = (claimsData.claims.email as string | undefined) ?? profile?.email ?? "";

  return {
    id: userId,
    email,
    fullName: profile?.full_name || email.split("@")[0] || "",
    phone: profile?.phone ?? null,
    city: profile?.city ?? null,
    district: profile?.district ?? null,
    bio: profile?.bio ?? null,
    avatarUrl: profile?.avatar_url ?? null,
    whatsappEnabled: Boolean(profile?.whatsapp_enabled),
    telegramEnabled: Boolean(profile?.telegram_enabled),
    telegramUsername: profile?.telegram_username ?? null,
    createdAt: profile?.created_at ?? null,
    role: profile?.role === "admin" ? "admin" : "user",
    isSuspended: Boolean(profile?.is_suspended),
  };
}
