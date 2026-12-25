/** Production domain. */
export const PRODUCTION_SITE_URL = "https://gacvla.xyz";

/**
 * Public base URL without a trailing slash (used by sitemap, robots, canonical/Open Graph links and e-mail links).
 * Defaults to the production domain; on Vercel production a leftover *.vercel.app value is ignored
 * so the old address can never leak into SEO URLs. Previews and local runs may still set their own value.
 */
export function siteUrl() {
  const configured = (process.env.NEXT_PUBLIC_SITE_URL || "").trim().replace(/\/+$/, "");
  if (!configured) return PRODUCTION_SITE_URL;
  if (process.env.VERCEL_ENV === "production" && /^https?:\/\/[^/]*\.vercel\.app$/i.test(configured)) return PRODUCTION_SITE_URL;
  return configured;
}

/**
 * Search engines may index the site unless BLOCK_INDEXING=true is set on the server
 * (then robots.txt disallows everything and pages carry noindex).
 */
export function indexingAllowed() {
  return process.env.BLOCK_INDEXING !== "true";
}
