/**
 * Guards against putting a server-only Supabase key into a NEXT_PUBLIC_* variable.
 * Those variables are written into the browser bundle, so anyone could read the key.
 */

/** True when the value is a Supabase secret key or a legacy JWT whose role is service_role. */
export function isSecretSupabaseKey(value: string): boolean {
  const v = value.trim();
  if (v.startsWith("sb_secret_")) return true;
  const parts = v.split(".");
  if (parts.length !== 3) return false;
  try {
    const payload = JSON.parse(Buffer.from(parts[1].replace(/-/g, "+").replace(/_/g, "/"), "base64").toString("utf8")) as { role?: unknown };
    return payload.role === "service_role";
  } catch {
    return false;
  }
}

/** Names of NEXT_PUBLIC_* variables that hold a secret key. Values are never returned. */
export function findSecretsInPublicEnv(env: Record<string, string | undefined>): string[] {
  return Object.entries(env)
    .filter(([name, value]) => name.startsWith("NEXT_PUBLIC_") && typeof value === "string" && isSecretSupabaseKey(value))
    .map(([name]) => name);
}
