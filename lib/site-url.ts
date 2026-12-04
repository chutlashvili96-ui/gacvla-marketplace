/** Public base URL without a trailing slash (used by sitemap, robots and canonical links). */
export function siteUrl() {
  return (process.env.NEXT_PUBLIC_SITE_URL || "https://gacvla-marketplace.vercel.app").replace(/\/+$/, "");
}
