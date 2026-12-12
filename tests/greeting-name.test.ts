import { describe, expect, it } from "vitest";
import { greetingName } from "@/lib/greeting-name";

describe("greetingName", () => {
  it("uses the first word of a real name", () => {
    expect(greetingName("გიორგი ჭუტლაშვილი", "a@b.ge")).toBe("გიორგი");
    expect(greetingName("  Nino   K ", "x@y.com")).toBe("Nino");
  });
  it("does not greet by the e-mail prefix", () => {
    expect(greetingName("chutlashvili96", "chutlashvili96@gmail.com")).toBe("");
    expect(greetingName("Chutlashvili96", "chutlashvili96@gmail.com")).toBe("");
  });
  it("does not greet by something that looks like a username", () => {
    expect(greetingName("giorgi_96", "other@x.com")).toBe("");
    expect(greetingName("nino.k", "other@x.com")).toBe("");
  });
  it("returns nothing for an empty name", () => {
    expect(greetingName("", "a@b.ge")).toBe("");
    expect(greetingName(null, null)).toBe("");
  });
});
