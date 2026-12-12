// Runs before `next build` (npm "prebuild"). Fails the build if a server-only Supabase key sits in a NEXT_PUBLIC_* variable.
// Self-contained copy of the check in lib/security/public-env.ts (kept in sync by tests/public-env.test.ts).
function isSecretSupabaseKey(value) {
  const v = value.trim();
  if (v.startsWith("sb_secret_")) return true;
  const parts = v.split(".");
  if (parts.length !== 3) return false;
  try {
    const payload = JSON.parse(Buffer.from(parts[1].replace(/-/g, "+").replace(/_/g, "/"), "base64").toString("utf8"));
    return payload.role === "service_role";
  } catch {
    return false;
  }
}

const bad = Object.entries(process.env)
  .filter(([name, value]) => name.startsWith("NEXT_PUBLIC_") && typeof value === "string" && isSecretSupabaseKey(value))
  .map(([name]) => name);

if (bad.length > 0) {
  console.error(`\nBuild stopped: ${bad.join(", ")} holds a secret Supabase key.`);
  console.error("NEXT_PUBLIC_* values are shipped to every visitor's browser. Put the publishable key (sb_publishable_...) there");
  console.error("and keep the secret key only in SUPABASE_SERVICE_ROLE_KEY. If a secret key was exposed, rotate it in Supabase.\n");
  process.exit(1);
}
