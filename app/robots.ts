import type { MetadataRoute } from "next";
import { indexingAllowed, siteUrl } from "@/lib/site-url";

export default function robots(): MetadataRoute.Robots {
  // The whole site is closed to search engines only when BLOCK_INDEXING=true (see indexingAllowed).
  if (!indexingAllowed()) return { rules: [{ userAgent: "*", disallow: "/" }] };
  return {
    rules: [{ userAgent: "*", allow: "/", disallow: ["/account", "/admin", "/api/", "/auth/", "/messages", "/favorites", "/listings/", "/search?", "/listing/*/edit"] }],
    sitemap: `${siteUrl()}/sitemap.xml`,
  };
}
