/** Public base URL without a trailing slash (used by sitemap, robots and canonical links). */
export function siteUrl() {
  return (process.env.NEXT_PUBLIC_SITE_URL || "https://gacvla-marketplace.vercel.app").replace(/\/+$/, "");
}

/**
 * Search engines may index the site only when ALLOW_INDEXING=true is set on the server.
 * Unset (the default) means "closed": robots.txt disallows everything and pages carry noindex.
 */
export function indexingAllowed() {
  return process.env.ALLOW_INDEXING === "true";
}
