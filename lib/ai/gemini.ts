import "server-only";
import { ApiError, GoogleGenAI, type Part, type Schema, type ThinkingLevel } from "@google/genai";

/**
 * The only place that talks to Google Gemini. Runs on the server; the key comes from
 * GEMINI_API_KEY and never reaches the browser. gemini-2.5-flash was shut down on 1 Dec 2026 (the API answers 404), so this uses gemini-3.8-flash, which
 * Google lists on the free tier (checked on the Gemini deprecations page). There is no automatic switch to another model.
 */
export const GEMINI_MODEL = "gemini-3.8-flash";
/** Used only when the main model keeps answering "unavailable". Also on Google's free tier; never a paid switch. */
export const GEMINI_FALLBACK_MODEL = "gemini-3.5-flash-lite";
/** One shared time limit for everything below (attempts, pauses and the fallback), so waiting never grows. */
const TOTAL_TIMEOUT_MS = 22_000;
/** Pauses before the 2nd and 3rd try of the main model after a 503. */
const RETRY_DELAYS_MS = [700, 1500];
/** One try of the main model may take at most this long; after that the fallback model gets the remaining time. */
const ATTEMPT_TIMEOUT_MS = 10_000;

/** Models that answered 400 to a thinking setting: they are called without it from then on (until the server restarts). */
const noThinkingConfig = new Set<string>();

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

const wait = (ms: number, signal: AbortSignal) =>
  new Promise<void>((resolve, reject) => {
    if (signal.aborted) return reject(signal.reason);
    const t = setTimeout(resolve, ms);
    signal.addEventListener("abort", () => { clearTimeout(t); reject(signal.reason); }, { once: true });
  });

const isTimeout = (e: unknown) => e instanceof Error && (e.name === "TimeoutError" || e.name === "AbortError");
/** Statuses where trying the same request again (or on the other model) makes sense. */
const isUnavailable = (e: unknown) => e instanceof ApiError && (e.status === 503 || e.status === 500 || e.status === 504);

function logFailure(model: string, attempt: number, error: unknown) {
  // Status and Google's own message only, never prompts, images or keys (anything key-like is masked).
  console.error("Gemini request failed:", JSON.stringify({
    model, attempt,
    status: error instanceof ApiError ? error.status : null,
    name: error instanceof Error ? error.name : "unknown",
    message: error instanceof Error ? safeLogText(error.message) : "",
  }));
}

/**
 * Asks Gemini for a JSON answer that follows `schema`. Returns the raw text; callers must validate it.
 * A request is counted once by the caller: the retries below are inside this one call.
 * On 503 it tries the main model up to 3 times, then the fallback model once.
 */
export async function generateJson(opts: { system: string; parts: Part[]; schema: unknown; maxOutputTokens?: number; /** Use the lighter, faster model first (short answers); the stronger model is then the fallback. */ fast?: boolean }): Promise<string> {
  const ai = getClient();
  const signal = AbortSignal.timeout(TOTAL_TIMEOUT_MS);

  const call = async (model: string, capped: boolean): Promise<string> => {
    // Short chat answers do not need long "thinking": minimal thinking makes them much faster.
    const useThinking = Boolean(opts.fast) && !noThinkingConfig.has(model);
    const request = (withThinking: boolean) => ai.models.generateContent({
      model,
      contents: [{ role: "user", parts: opts.parts }],
      config: {
        ...(withThinking ? { thinkingConfig: { thinkingLevel: "MINIMAL" as ThinkingLevel } } : {}),
        systemInstruction: opts.system,
        responseMimeType: "application/json",
        responseSchema: opts.schema as Schema,
        temperature: 0.4,
        maxOutputTokens: opts.maxOutputTokens ?? 8192,
        // The last model may use all the time that is left; earlier tries are capped so that it still gets a turn.
        abortSignal: capped ? AbortSignal.any([signal, AbortSignal.timeout(ATTEMPT_TIMEOUT_MS)]) : signal,
      },
    });
    let response;
    try {
      response = await request(useThinking);
    } catch (error) {
      // This model does not accept the thinking setting: remember it and ask again without it.
      if (useThinking && error instanceof ApiError && error.status === 400 && /think/i.test(error.message)) {
        noThinkingConfig.add(model);
        response = await request(false);
      } else {
        throw error;
      }
    }
    const text = response.text;
    if (!text) throw new AiError("failed", `empty_${response.candidates?.[0]?.finishReason ?? "none"}`);
    // Georgian text uses many tokens: a cut-off answer is not valid JSON, so say so clearly.
    if (response.candidates?.[0]?.finishReason === "MAX_TOKENS") throw new AiError("failed", "truncated");
    return text;
  };

  let last: unknown;
  const [main, other] = opts.fast ? [GEMINI_FALLBACK_MODEL, GEMINI_MODEL] : [GEMINI_MODEL, GEMINI_FALLBACK_MODEL];
  const plan = [main, main, main, other];
  for (let i = 0; i < plan.length; i++) {
    try {
      if (i > 0 && plan[i] === plan[i - 1]) await wait(RETRY_DELAYS_MS[i - 1], signal);
      return await call(plan[i], i < plan.length - 1);
    } catch (error) {
      last = error;
      if (error instanceof AiError) throw error;
      if (error instanceof ApiError && error.status === 429) throw new AiError("quota", "gemini_429");
      if (signal.aborted) throw new AiError("timeout");
      logFailure(plan[i], i + 1, error);
      if (isTimeout(error)) {
        // This try was too slow (not the whole request): do not wait again, hand the rest of the time to the fallback model.
        if (plan[i] === other) throw new AiError("timeout");
        i = plan.length - 2;
        continue;
      }
      // Only "unavailable" answers are worth another try; a 400 or 403 would fail the same way again.
      if (!isUnavailable(error) && !(error instanceof ApiError && error.status === 404 && plan[i] === main)) break;
      if (error instanceof ApiError && error.status === 404) i = plan.length - 2; // main model is gone: go straight to the fallback
    }
  }
  throw new AiError("failed", last instanceof ApiError ? `gemini_${last.status}` : "gemini_unknown");
}
