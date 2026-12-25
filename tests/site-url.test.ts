import { afterEach, describe, expect, it, vi } from "vitest";
import { PRODUCTION_SITE_URL, siteUrl } from "@/lib/site-url";

afterEach(() => vi.unstubAllEnvs());

describe("siteUrl", () => {
  it("defaults to the production domain", () => {
    vi.stubEnv("NEXT_PUBLIC_SITE_URL", "");
    expect(siteUrl()).toBe("https://gacvla.xyz");
    expect(PRODUCTION_SITE_URL).toBe("https://gacvla.xyz");
  });
  it("strips trailing slashes", () => {
    vi.stubEnv("NEXT_PUBLIC_SITE_URL", "https://gacvla.xyz/");
    expect(siteUrl()).toBe("https://gacvla.xyz");
  });
  it("ignores a leftover vercel.app value in production", () => {
    vi.stubEnv("NEXT_PUBLIC_SITE_URL", "https://gacvla-marketplace.vercel.app");
    vi.stubEnv("VERCEL_ENV", "production");
    expect(siteUrl()).toBe("https://gacvla.xyz");
  });
  it("allows a vercel.app value on previews", () => {
    vi.stubEnv("NEXT_PUBLIC_SITE_URL", "https://x-git-y.vercel.app");
    vi.stubEnv("VERCEL_ENV", "preview");
    expect(siteUrl()).toBe("https://x-git-y.vercel.app");
  });
});
