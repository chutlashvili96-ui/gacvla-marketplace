/**
 * Only allow redirects to paths on this site ("/account"), never to other
 * origins ("//evil.com", "https://…") — prevents open-redirect abuse.
 */
export function safeNextPath(value: unknown, fallback = "/account"): string {
  if (typeof value !== "string") return fallback;
  if (!value.startsWith("/") || value.startsWith("//") || value.startsWith("/\\")) return fallback;
  return value;
}
