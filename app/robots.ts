import type { MetadataRoute } from "next";
import { siteUrl } from "@/lib/site-url";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [{ userAgent: "*", allow: "/", disallow: ["/account", "/admin", "/api/", "/auth/", "/messages", "/favorites", "/listings/", "/search?", "/listing/*/edit"] }],
    sitemap: `${siteUrl()}/sitemap.xml`,
  };
}
