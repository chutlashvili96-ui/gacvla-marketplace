import "server-only";

/**
 * Server-side logging that never writes personal data or secrets.
 * Only error names/codes/messages and explicitly whitelisted context keys are logged;
 * anything that looks like an e-mail, phone number, IBAN or token is masked.
 */
const SAFE_KEYS = new Set(["orderId", "listingId", "userId", "conversationId", "code", "status", "route", "action", "count"]);

const MASKS: Array<[RegExp, string]> = [
  [/[\w.+-]+@[\w-]+\.[\w.-]+/g, "[email]"],
  [/\bGE\d{2}[A-Z]{2}[0-9A-Z]{16}\b/gi, "[iban]"],
  [/\beyJ[\w-]+\.[\w-]+\.[\w-]+\b/g, "[jwt]"],
  [/(?:\+?\d[\s-]?){9,15}/g, "[phone]"],
  [/\b(?:sk|pk|sb)_[\w-]{10,}\b/g, "[key]"],
];

export function scrub(text: string) {
  return MASKS.reduce((value, [pattern, replacement]) => value.replace(pattern, replacement), text);
}

function describe(error: unknown) {
  if (error instanceof Error) return scrub(`${error.name}: ${error.message}`);
  if (error && typeof error === "object") {
    const { code, message } = error as { code?: unknown; message?: unknown };
    return scrub([code, message].filter((part) => typeof part === "string").join(" ") || "unknown error");
  }
  return typeof error === "string" ? scrub(error) : "unknown error";
}

function safeContext(context?: Record<string, unknown>) {
  if (!context) return undefined;
  const entries = Object.entries(context).filter(([key, value]) =>
    SAFE_KEYS.has(key) && (typeof value === "string" || typeof value === "number" || typeof value === "boolean"));
  return entries.length ? Object.fromEntries(entries.map(([key, value]) => [key, typeof value === "string" ? scrub(value) : value])) : undefined;
}

/** logError("Listing update failed", error) or logError("…", { orderId }) */
export function logError(label: string, errorOrContext?: unknown, context?: Record<string, unknown>) {
  const isContext = errorOrContext !== null && typeof errorOrContext === "object" && !(errorOrContext instanceof Error)
    && !("code" in (errorOrContext as object)) && !("message" in (errorOrContext as object));
  const detail = isContext ? undefined : errorOrContext === undefined ? undefined : describe(errorOrContext);
  const ctx = safeContext(isContext ? errorOrContext as Record<string, unknown> : context);
  console.error(scrub(label), ...(detail ? [detail] : []), ...(ctx ? [ctx] : []));
}
