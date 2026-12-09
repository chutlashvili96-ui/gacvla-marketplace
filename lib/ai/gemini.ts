import "server-only";
import { ApiError, GoogleGenAI, type Part, type Schema } from "@google/genai";

/**
 * The only place that talks to Google Gemini. Runs on the server; the key comes from
 * GEMINI_API_KEY and never reaches the browser. gemini-2.5-flash is on Google's free tier
 * (checked on the Gemini API pricing page). There is no automatic switch to another model.
 */
export const GEMINI_MODEL = "gemini-2.5-flash";
const TIMEOUT_MS = 25_000;

export type AiErrorCode = "not_configured" | "quota" | "timeout" | "failed";

export class AiError extends Error {
  constructor(readonly code: AiErrorCode) {
    super(code);
  }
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
        maxOutputTokens: opts.maxOutputTokens ?? 1024,
        thinkingConfig: { thinkingBudget: 0 },
        abortSignal: AbortSignal.timeout(TIMEOUT_MS),
      },
    });
    const text = response.text;
    if (!text) throw new AiError("failed");
    return text;
  } catch (error) {
    if (error instanceof AiError) throw error;
    if (error instanceof ApiError && (error.status === 429 || error.status === 403)) throw new AiError("quota");
    if (error instanceof Error && (error.name === "TimeoutError" || error.name === "AbortError")) throw new AiError("timeout");
    // Log only the kind of failure: never prompts, images or keys.
    console.error("Gemini request failed:", error instanceof ApiError ? `status ${error.status}` : error instanceof Error ? error.name : "unknown");
    throw new AiError("failed");
  }
}
