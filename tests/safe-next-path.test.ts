import { describe, expect, it } from "vitest";
import { safeNextPath } from "@/lib/auth/redirects";

describe("safeNextPath", () => {
  it("keeps paths on this site", () => {
    for (const good of ["/", "/account", "/listing/abc?from=search#photos", "/search?q=%2F%2Fx"]) {
      expect(safeNextPath(good)).toBe(good);
    }
  });
  it("rejects anything that could leave the site", () => {
    const bad = [
      "https://evil.example", "//evil.example", "/\\evil.example", "evil.example", "",
      "/\t/evil.example", "/\n/evil.example", "/\r/evil.example", "/\t\\evil.example",
      "/..//evil.example", "/.//evil.example", null, undefined, ["/account"],
    ];
    for (const value of bad) expect(safeNextPath(value)).toBe("/account");
  });
});
