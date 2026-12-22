import { describe, expect, it } from "vitest";
import { defaultAvatar, encodeAvatar, parseAvatar } from "@/lib/avatar-art";

describe("avatar art code", () => {
  it("round-trips a config", () => {
    expect(parseAvatar(encodeAvatar(defaultAvatar))).toEqual(defaultAvatar);
  });
  it("rejects photo URLs, junk, out-of-range and missing parts", () => {
    expect(parseAvatar("https://x.test/a.jpg")).toBeNull();
    expect(parseAvatar(null)).toBeNull();
    expect(parseAvatar("avatar:v1:b99.s1.h2.c0.e1.m0.a1.t4")).toBeNull();
    expect(parseAvatar("avatar:v1:b1.s1.h2")).toBeNull();
    expect(parseAvatar("avatar:v1:b1.s1.h2.c0.e1.m0.a1.t4.x1")).toBeNull();
  });
});
