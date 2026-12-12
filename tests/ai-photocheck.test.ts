import { describe, expect, it } from "vitest";
import { parseVerdict } from "@/lib/ai/photocheck";

const base = { severity: "none", kind: "none", reason: "", badImages: [], match: "match", matchNote: "", mismatchImages: [] };
const run = (o: object, n = 3) => parseVerdict(JSON.stringify({ ...base, ...o }), n);

describe("parseVerdict", () => {
  it("passes a matching, harmless listing", () => {
    expect(run({})).toEqual({ action: "ok", blockKind: null, message: "", badImages: [], flag: null });
  });
  it("blocks only with valid photo numbers and converts them to 0-based positions", () => {
    const v = run({ severity: "block", kind: "prohibited", reason: "ფოტოზე იარაღია", badImages: [2, 2, 9, 0, 1.5] })!;
    expect(v.action).toBe("block");
    expect(v.badImages).toEqual([1]);
    expect(v.flag?.reason).toBe("prohibited");
  });
  it("downgrades a block without usable photo numbers to a warning for review", () => {
    const v = run({ severity: "block", kind: "prohibited", reason: "იარაღი", badImages: [] })!;
    expect(v.action).toBe("warn");
    expect(v.badImages).toEqual([]);
    expect(v.flag).not.toBeNull();
  });
  it("warns on review severity and asks for a flag", () => {
    const v = run({ severity: "review", kind: "scam", reason: "ეჭვია" })!;
    expect(v.action).toBe("warn");
    expect(v.flag?.reason).toBe("scam");
  });
  it("blocks the photos that do not fit the text", () => {
    const m = run({ match: "mismatch", matchNote: "ფოტოზე ველოსიპედია, აღწერაში ტელეფონი.", mismatchImages: [2, 2, 9] })!;
    expect(m.action).toBe("block");
    expect(m.blockKind).toBe("mismatch");
    expect(m.badImages).toEqual([1]);
    expect(m.message).toContain("ველოსიპედია");
    expect(m.flag?.reason).toBe("other");
  });
  it("holds back every photo when a mismatch names none", () => {
    expect(run({ match: "mismatch", matchNote: "სხვა ნივთია." })!.badImages).toEqual([0, 1, 2]);
  });
  it("does not warn when the photo is just unclear", () => {
    expect(run({ match: "unclear" })!.action).toBe("ok");
  });
  it("rejects unusable answers", () => {
    expect(parseVerdict("nope", 3)).toBeNull();
    expect(parseVerdict(JSON.stringify({ severity: "maybe", match: "match" }), 3)).toBeNull();
  });
});
