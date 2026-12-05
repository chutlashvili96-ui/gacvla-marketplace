import { describe, expect, it } from "vitest";
import { safeReturnTo } from "@/lib/safe-return";

const id = "0b7e3b5a-8f1c-4a2d-9c3e-1234567890ab";

describe("safeReturnTo", () => {
  it("accepts listing and chat pages", () => {
    expect(safeReturnTo(`/listing/${id}`, "/")).toBe(`/listing/${id}`);
    expect(safeReturnTo(`/messages/${id}`, "/")).toBe(`/messages/${id}`);
  });
  it("rejects anything else", () => {
    for (const bad of ["https://evil.example", "//evil.example", `/listing/${id}/../../x`, "/admin", "/account", "", null]) {
      expect(safeReturnTo(bad, "/fallback")).toBe("/fallback");
    }
  });
});
