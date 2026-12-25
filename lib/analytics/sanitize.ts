/**
 * Everything sent to Google Analytics passes through here. Allow-lists only:
 * unknown paths, query parameters and event values are dropped.
 */
const UUID = "[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}";
const STATIC_PATHS = new Set([
  "/", "/search", "/near", "/favorites", "/listings/new", "/account", "/account/edit", "/account/searches",
  "/messages", "/about", "/contact", "/terms", "/privacy", "/help", "/safety",
  "/auth/login", "/auth/register", "/auth/forgot-password", "/auth/update-password", "/auth/check-email",
]);
const QUERY_KEYS = ["type", "category", "city", "district", "condition", "sort", "since", "page",
  "utm_source", "utm_medium", "utm_campaign", "utm_term", "utm_content", "gclid"];
const PARAM_KEYS = new Set(["method", "listing_id", "listing_type", "category", "city", "has_query", "results_count", "photo_count"]);

const isUuid = (v: string) => new RegExp(`^${UUID}$`, "i").test(v);
/** Short machine-like values only: no spaces, no "@", no long digit runs (phone or ID numbers). */
const isSafeValue = (v: string) => /^[A-Za-z0-9_-]{1,100}$/.test(v) && !/\d{6,}/.test(v);

/** Route template for a path. Ids of people and conversations are never kept; public listing ids are. */
export function sanitizePath(pathname: string): string {
  if (STATIC_PATHS.has(pathname)) return pathname;
  if (/^\/c\/[a-z0-9-]{1,40}$/.test(pathname)) return pathname;
  const listing = pathname.match(/^\/listing\/([^/]+)(\/edit)?$/);
  if (listing) return `/listing/${isUuid(listing[1]) || isSafeValue(listing[1]) ? listing[1] : ":id"}${listing[2] ?? ""}`;
  if (/^\/u\/[^/]+$/.test(pathname)) return "/u/:id";
  if (/^\/messages\/[^/]+$/.test(pathname)) return "/messages/:id";
  if (pathname === "/admin" || pathname.startsWith("/admin/")) return "/admin";
  return "/other";
}

export function sanitizeQuery(search: string): string {
  const source = new URLSearchParams(search);
  const kept = new URLSearchParams();
  for (const key of QUERY_KEYS) {
    const value = source.get(key);
    // gclid is Google's own click id and may contain long digit runs.
    if (value && (key === "gclid" ? /^[A-Za-z0-9_-]{1,200}$/.test(value) : isSafeValue(value))) kept.set(key, value);
  }
  const qs = kept.toString();
  return qs ? `?${qs}` : "";
}

export function sanitizeParams(params: Record<string, unknown>) {
  const clean: Record<string, string | number | boolean> = {};
  for (const [key, value] of Object.entries(params)) {
    if (!PARAM_KEYS.has(key)) continue;
    if (typeof value === "boolean" || (typeof value === "number" && Number.isFinite(value))) clean[key] = value;
    else if (typeof value === "string" && (isSafeValue(value) || (key === "listing_id" && isUuid(value)))) clean[key] = value;
  }
  return clean;
}
