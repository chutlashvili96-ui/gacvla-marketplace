import type { MetadataRoute } from "next";
import { createClient } from "@supabase/supabase-js";
import { categories } from "@/lib/data/categories";
import { getPlatformSettings, isCategoryEnabled } from "@/lib/platform-settings";
import { siteUrl } from "@/lib/site-url";

/** Home, info pages, visible categories and up to 5000 newest public listings. */
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const base = siteUrl();
  const settings = await getPlatformSettings();
  const entries: MetadataRoute.Sitemap = [
    { url: base, changeFrequency: "daily", priority: 1 },
    ...["about", "help", "safety", "terms", "privacy", "contact"].map((slug) => ({ url: `${base}/${slug}`, changeFrequency: "monthly" as const, priority: 0.3 })),
    ...categories.filter((c) => isCategoryEnabled(settings, c.slug)).map((c) => ({ url: `${base}/c/${c.slug}`, changeFrequency: "daily" as const, priority: 0.7 })),
  ];

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (url && anonKey) {
    const supabase = createClient(url, anonKey, { auth: { autoRefreshToken: false, persistSession: false } });
    const { data } = await supabase.from("listings").select("id,updated_at,type,category_slug").eq("status", "active")
      .in("type", settings.enabledListingTypes).order("created_at", { ascending: false }).limit(5000);
    for (const row of data ?? []) {
      if (!isCategoryEnabled(settings, row.category_slug)) continue;
      entries.push({ url: `${base}/listing/${row.id}`, lastModified: row.updated_at ?? undefined, changeFrequency: "weekly", priority: 0.6 });
    }
  }
  return entries;
}
