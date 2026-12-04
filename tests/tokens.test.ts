import { describe, expect, it } from "vitest";
import { searchTokens, stemWord } from "@/lib/search/tokens";

describe("stemWord", () => {
  it("reduces Georgian forms of one word to the same stem", () => {
    const forms = ["ეტლი", "ეტლს", "ეტლები", "ეტლში"].map(stemWord);
    expect(new Set(forms).size).toBe(1);
    expect(forms[0]).toBe("ეტლ");
  });
  it("leaves short and Latin words alone", () => {
    expect(stemWord("კარი")).toBe("კარ");
    expect(stemWord("ბარ")).toBe("ბარ");
    expect(stemWord("iphone")).toBe("iphone");
  });
  it("never shortens below three letters", () => {
    expect(stemWord("წიგნი").length).toBeGreaterThanOrEqual(3);
  });
});

describe("searchTokens", () => {
  it("lower-cases, splits and removes duplicates", () => {
    expect(searchTokens("iPhone  IPHONE 13")).toEqual(["iphone", "13"]);
  });
  it("strips characters that mean something to LIKE or filters", () => {
    expect(searchTokens("100% a_b (x),y")).toEqual(["100", "a", "b", "x", "y"].filter((t) => t.length >= 2));
  });
  it("returns nothing for blank input and caps the number of words", () => {
    expect(searchTokens("   ")).toEqual([]);
    expect(searchTokens("aa bb cc dd ee ff gg hh").length).toBe(6);
  });
});
