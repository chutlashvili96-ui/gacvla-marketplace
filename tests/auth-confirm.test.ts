import { describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

const verifyOtp = vi.fn();
const exchangeCodeForSession = vi.fn();
vi.mock("@/lib/supabase/server", () => ({
  createSupabaseServerClient: async () => ({ auth: { verifyOtp, exchangeCodeForSession } }),
}));

import { GET, POST } from "@/app/auth/confirm/route";

const base = "https://gacvla.xyz";

describe("/auth/confirm", () => {
  it("GET with token_hash does not spend the token and forwards to the button page", async () => {
    const res = await GET(new NextRequest(`${base}/auth/confirm?token_hash=abc&type=recovery&next=/auth/update-password`));
    expect(verifyOtp).not.toHaveBeenCalled();
    const loc = new URL(res.headers.get("location")!);
    expect(loc.pathname).toBe("/auth/continue");
    expect(loc.searchParams.get("token_hash")).toBe("abc");
    expect(loc.searchParams.get("next")).toBe("/auth/update-password");
  });

  it("POST verifies the token and redirects with 303", async () => {
    verifyOtp.mockResolvedValueOnce({ error: null });
    const body = new URLSearchParams({ token_hash: "abc", type: "recovery", next: "/auth/update-password" });
    const res = await POST(new NextRequest(`${base}/auth/confirm`, { method: "POST", body }));
    expect(verifyOtp).toHaveBeenCalledWith({ type: "recovery", token_hash: "abc" });
    expect(res.status).toBe(303);
    expect(new URL(res.headers.get("location")!).pathname).toBe("/auth/update-password");
  });

  it("POST with a bad token or type goes to the login error", async () => {
    verifyOtp.mockResolvedValueOnce({ error: { message: "expired" } });
    const bad = await POST(new NextRequest(`${base}/auth/confirm`, { method: "POST", body: new URLSearchParams({ token_hash: "x", type: "recovery" }) }));
    expect(new URL(bad.headers.get("location")!).searchParams.get("error")).toBe("link");
    const wrongType = await POST(new NextRequest(`${base}/auth/confirm`, { method: "POST", body: new URLSearchParams({ token_hash: "x", type: "evil" }) }));
    expect(new URL(wrongType.headers.get("location")!).searchParams.get("error")).toBe("link");
  });

  it("POST never redirects off-site", async () => {
    verifyOtp.mockResolvedValueOnce({ error: null });
    const res = await POST(new NextRequest(`${base}/auth/confirm`, { method: "POST", body: new URLSearchParams({ token_hash: "a", type: "recovery", next: "//evil.com" }) }));
    expect(new URL(res.headers.get("location")!).origin).toBe(base);
  });
});
