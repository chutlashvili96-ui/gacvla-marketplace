import "server-only";
import { ApiError, GoogleGenAI, type Part, type Schema } from "@google/genai";

/**
 * The only place that talks to Google Gemini. Runs on the server; the key comes from
 * GEMINI_API_KEY and never reaches the browser. gemini-2.5-flash was shut down on 1 Dec 2026 (the API answers 404), so this uses gemini-3.8-flash, which
 * Google lists on the free tier (checked on the Gemini deprecations page). There is no automatic switch to another model.
 */
export const GEMINI_MODEL = "gemini-3.8-flash";
const TIMEOUT_MS = 25_000;

export type AiErrorCode = "not_configured" | "quota" | "timeout" | "failed";

export class AiError extends Error {
  /** `detail` is a short, harmless label (never a prompt, image or key) that helps find out why a request failed. */
  constructor(readonly code: AiErrorCode, readonly detail?: string) {
    super(code);
  }
}

/** Shortens a provider message for logs and masks anything that looks like an API key. */
function safeLogText(text: string): string {
  return text.replace(/AIza[0-9A-Za-z_-]{20,}/g, "[key]").replace(/\s+/g, " ").slice(0, 400);
}

let client: GoogleGenAI | null = null;
function getClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) throw new AiError("not_configured");
  client ??= new GoogleGenAI({ apiKey });
  return client;
}

export function isAiConfigured(): boolean {
  return Boolean(process.env.GEMINI_API_KEY);
}

/** Asks Gemini for a JSON answer that follows `schema`. Returns the raw text; callers must validate it. */
export async function generateJson(opts: { system: string; parts: Part[]; schema: unknown; maxOutputTokens?: number }): Promise<string> {
  const ai = getClient();
  try {
    const response = await ai.models.generateContent({
      model: GEMINI_MODEL,
      contents: [{ role: "user", parts: opts.parts }],
      config: {
        systemInstruction: opts.system,
        responseMimeType: "application/json",
        responseSchema: opts.schema as Schema,
        temperature: 0.4,
        maxOutputTokens: opts.maxOutputTokens ?? 8192,
        abortSignal: AbortSignal.timeout(TIMEOUT_MS),
      },
    });
    const text = response.text;
    if (!text) throw new AiError("failed", `empty_${response.candidates?.[0]?.finishReason ?? "none"}`);
    // Georgian text uses many tokens: a cut-off answer is not valid JSON, so say so clearly.
    if (response.candidates?.[0]?.finishReason === "MAX_TOKENS") throw new AiError("failed", "truncated");
    return text;
  } catch (error) {
    if (error instanceof AiError) throw error;
    if (error instanceof ApiError && error.status === 429) throw new AiError("quota", "gemini_429");
    if (error instanceof Error && (error.name === "TimeoutError" || error.name === "AbortError")) throw new AiError("timeout");
    // Log what Google answered (status and its own message) so a failure can be diagnosed from Vercel logs.
    // Never the prompt, the images or the key: anything that looks like a key is masked.
    console.error("Gemini request failed:", JSON.stringify({
      model: GEMINI_MODEL,
      status: error instanceof ApiError ? error.status : null,
      name: error instanceof Error ? error.name : "unknown",
      message: error instanceof Error ? safeLogText(error.message) : "",
    }));
    throw new AiError("failed", error instanceof ApiError ? `gemini_${error.status}` : "gemini_unknown");
  }
}
