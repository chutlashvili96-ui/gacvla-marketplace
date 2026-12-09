import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
const generateContent = vi.fn();
vi.mock("@google/genai", () => {
  class ApiError extends Error {
    public status: number;
    constructor(o: { status: number; message: string }) { super(o.message); this.status = o.status; this.name = "ApiError"; }
  }
  class GoogleGenAI { models = { generateContent }; }
  return { ApiError, GoogleGenAI, ThinkingLevel: { MINIMAL: "MINIMAL" } };
});

import { ApiError } from "@google/genai";
import { AiError, GEMINI_FALLBACK_MODEL, GEMINI_MODEL, generateJson } from "@/lib/ai/gemini";

const run = async (fast = false) => {
  const p = generateJson({ system: "s", parts: [{ text: "hi" }], schema: {}, fast });
  const settled = p.then((v) => ({ ok: v }), (e) => ({ err: e as AiError }));
  await vi.runAllTimersAsync();
  return settled;
};
const models = () => generateContent.mock.calls.map((c) => c[0].model);
const ok = { text: '{"a":1}', candidates: [{ finishReason: "STOP" }] };

beforeEach(() => { vi.useFakeTimers(); process.env.GEMINI_API_KEY = "test-key"; generateContent.mockReset(); vi.spyOn(console, "error").mockImplementation(() => {}); });
afterEach(() => { vi.useRealTimers(); vi.restoreAllMocks(); });

describe("generateJson retries", () => {
  it("answers on the first try without any retry", async () => {
    generateContent.mockResolvedValueOnce(ok);
    expect(await run()).toEqual({ ok: '{"a":1}' });
    expect(models()).toEqual([GEMINI_MODEL]);
  });
  it("retries the main model after a 503 and succeeds", async () => {
    generateContent.mockRejectedValueOnce(new ApiError({ status: 503, message: "busy" })).mockResolvedValueOnce(ok);
    expect(await run()).toEqual({ ok: '{"a":1}' });
    expect(models()).toEqual([GEMINI_MODEL, GEMINI_MODEL]);
  });
  it("uses the fallback model after three 503 answers from the main model", async () => {
    generateContent.mockRejectedValueOnce(new ApiError({ status: 503, message: "busy" })).mockRejectedValueOnce(new ApiError({ status: 503, message: "busy" })).mockRejectedValueOnce(new ApiError({ status: 503, message: "busy" })).mockResolvedValueOnce(ok);
    expect(await run()).toEqual({ ok: '{"a":1}' });
    expect(models()).toEqual([GEMINI_MODEL, GEMINI_MODEL, GEMINI_MODEL, GEMINI_FALLBACK_MODEL]);
  });
  it("fails with a clear error when the fallback fails too", async () => {
    generateContent.mockRejectedValue(new ApiError({ status: 503, message: "busy" }));
    const r = (await run()) as { err: AiError };
    expect(r.err).toBeInstanceOf(AiError);
    expect(r.err.code).toBe("failed");
    expect(r.err.detail).toBe("gemini_503");
    expect(generateContent).toHaveBeenCalledTimes(4);
  });
  it("does not retry quota errors or bad requests", async () => {
    generateContent.mockRejectedValueOnce(new ApiError({ status: 429, message: "q" }));
    expect(((await run()) as { err: AiError }).err.code).toBe("quota");
    expect(generateContent).toHaveBeenCalledTimes(1);
    generateContent.mockReset();
    generateContent.mockRejectedValueOnce(new ApiError({ status: 400, message: "bad" }));
    generateContent.mockRejectedValueOnce(new ApiError({ status: 400, message: "bad" }));
    expect(((await run()) as { err: AiError }).err.detail).toBe("gemini_400");
    // once more only because the first try had the thinking setting; never a third time and never the fallback
    expect(generateContent).toHaveBeenCalledTimes(2);
  });
  it("goes straight to the fallback when the main model no longer exists (404)", async () => {
    generateContent.mockRejectedValueOnce(new ApiError({ status: 404, message: "gone" })).mockResolvedValueOnce(ok);
    expect(await run()).toEqual({ ok: '{"a":1}' });
    expect(models()).toEqual([GEMINI_MODEL, GEMINI_FALLBACK_MODEL]);
  });
  it("asks for minimal thinking, and drops that setting if the model answers 400", async () => {
    generateContent.mockRejectedValueOnce(new ApiError({ status: 400, message: "thinking not supported" })).mockResolvedValueOnce(ok);
    expect(await run()).toEqual({ ok: '{"a":1}' });
    expect(generateContent.mock.calls[0][0].config.thinkingConfig).toBeDefined();
    expect(generateContent.mock.calls[1][0].config.thinkingConfig).toBeUndefined();
    expect(models()).toEqual([GEMINI_MODEL, GEMINI_MODEL]);
  });
  it("hands over to the fallback model when one try of the main model is too slow", async () => {
    const slow = Object.assign(new Error("slow"), { name: "TimeoutError" });
    generateContent.mockRejectedValueOnce(slow).mockResolvedValueOnce(ok);
    expect(await run()).toEqual({ ok: '{"a":1}' });
    expect(models()).toEqual([GEMINI_MODEL, GEMINI_FALLBACK_MODEL]);
  });
  it("reports a timeout when the fallback is slow too", async () => {
    const slow = Object.assign(new Error("slow"), { name: "TimeoutError" });
    generateContent.mockRejectedValue(slow);
    expect(((await run()) as { err: AiError }).err.code).toBe("timeout");
    expect(generateContent).toHaveBeenCalledTimes(2);
  });
  it("fast mode asks the light model first and falls back to the stronger one", async () => {
    generateContent.mockRejectedValueOnce(new ApiError({ status: 503, message: "busy" })).mockRejectedValueOnce(new ApiError({ status: 503, message: "busy" })).mockRejectedValueOnce(new ApiError({ status: 503, message: "busy" })).mockResolvedValueOnce(ok);
    expect(await run(true)).toEqual({ ok: '{"a":1}' });
    expect(models()).toEqual([GEMINI_FALLBACK_MODEL, GEMINI_FALLBACK_MODEL, GEMINI_FALLBACK_MODEL, GEMINI_MODEL]);
  });
  it("never logs the key or the prompt", async () => {
    const spy = vi.spyOn(console, "error");
    generateContent.mockRejectedValue(new ApiError({ status: 503, message: "key AIzaSyA1234567890abcdefghijklmnop invalid" }));
    await run();
    const logged = spy.mock.calls.flat().join(" ");
    expect(logged).not.toContain("AIzaSyA1234567890");
    expect(logged).not.toContain("test-key");
    expect(logged).not.toContain('"hi"');
  });
});
