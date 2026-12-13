/**
 * Only allow redirects to paths on this site ("/account"), never to other
 * origins ("//evil.com", "https://…") — prevents open-redirect abuse.
 * Control characters and backslashes are refused outright: URL parsers drop
 * tabs and newlines and read "\" as "/", so "/<TAB>/evil.com" would leave the site.
 */
export function safeNextPath(value: unknown, fallback = "/account"): string {
  if (typeof value !== "string" || !value.startsWith("/")) return fallback;
  if (/[\u0000-\u001f\u007f\\]/.test(value)) return fallback;
  // Also catches "//host" that only appears after dot segments ("/..//host").
  if (value.startsWith("//") || new URL(value, "https://site.invalid").pathname.startsWith("//")) return fallback;
  return value;
}
