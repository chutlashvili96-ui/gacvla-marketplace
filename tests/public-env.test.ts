import { execFileSync } from "node:child_process";
import { describe, expect, it } from "vitest";
import { findSecretsInPublicEnv, isSecretSupabaseKey } from "@/lib/security/public-env";

const jwt = (role: string) => `h.${Buffer.from(JSON.stringify({ role })).toString("base64url")}.s`;

describe("isSecretSupabaseKey", () => {
  it("flags secret keys and service_role JWTs", () => {
    expect(isSecretSupabaseKey("sb_secret_abc123")).toBe(true);
    expect(isSecretSupabaseKey(jwt("service_role"))).toBe(true);
  });
  it("lets publishable keys, anon JWTs and URLs through", () => {
    expect(isSecretSupabaseKey("sb_publishable_abc123")).toBe(false);
    expect(isSecretSupabaseKey(jwt("anon"))).toBe(false);
    expect(isSecretSupabaseKey("https://x.supabase.co")).toBe(false);
    expect(isSecretSupabaseKey("a.b.c")).toBe(false);
  });
});

describe("findSecretsInPublicEnv", () => {
  it("only looks at NEXT_PUBLIC_ variables and returns names, not values", () => {
    const found = findSecretsInPublicEnv({ NEXT_PUBLIC_SUPABASE_ANON_KEY: "sb_secret_x", SUPABASE_SERVICE_ROLE_KEY: "sb_secret_y", NEXT_PUBLIC_SUPABASE_URL: "https://x" });
    expect(found).toEqual(["NEXT_PUBLIC_SUPABASE_ANON_KEY"]);
  });
});

describe("scripts/check-public-env.mjs (the copy the build runs)", () => {
  const run = (env: Record<string, string>) => {
    try {
      execFileSync("node", ["scripts/check-public-env.mjs"], { env: { PATH: process.env.PATH ?? "", ...env } as NodeJS.ProcessEnv, stdio: "pipe" });
      return 0;
    } catch (e) {
      return (e as { status?: number }).status ?? 1;
    }
  };
  it("fails on a secret key in a public variable and passes otherwise", () => {
    expect(run({ NEXT_PUBLIC_SUPABASE_ANON_KEY: "sb_secret_x" })).toBe(1);
    expect(run({ NEXT_PUBLIC_SUPABASE_ANON_KEY: jwt("service_role") })).toBe(1);
    expect(run({ NEXT_PUBLIC_SUPABASE_ANON_KEY: "sb_publishable_x", SUPABASE_SERVICE_ROLE_KEY: "sb_secret_y" })).toBe(0);
  });
});
