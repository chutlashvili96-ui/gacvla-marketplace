import { describe, expect, it } from "vitest";
import { parseVerdict } from "@/lib/ai/photocheck";

const base = { severity: "none", kind: "none", reason: "", badImages: [], match: "match", matchNote: "" };
const run = (o: object, n = 3) => parseVerdict(JSON.stringify({ ...base, ...o }), n);

describe("parseVerdict", () => {
  it("passes a matching, harmless listing", () => {
    expect(run({})).toEqual({ action: "ok", message: "", badImages: [], flag: null });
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
  it("warns (with an admin flag) on review severity", () => {
    const v = run({ severity: "review", kind: "scam", reason: "ეჭვია" })!;
    expect(v.action).toBe("warn");
    expect(v.flag?.reason).toBe("scam");
  });
  it("blocks a clear mismatch between photos and text, without marking single photos", () => {
    const m = run({ match: "mismatch", matchNote: "ფოტოზე ველოსიპედია, აღწერაში ტელეფონი." })!;
    expect(m.action).toBe("block");
    expect(m.blockKind).toBe("mismatch");
    expect(m.badImages).toEqual([]);
    expect(m.message).toContain("ველოსიპედია");
  });
  it("does not warn when the photo is just unclear", () => {
    expect(run({ match: "unclear" })!.action).toBe("ok");
  });
  it("rejects unusable answers", () => {
    expect(parseVerdict("nope", 3)).toBeNull();
    expect(parseVerdict(JSON.stringify({ severity: "maybe", match: "match" }), 3)).toBeNull();
  });
});
