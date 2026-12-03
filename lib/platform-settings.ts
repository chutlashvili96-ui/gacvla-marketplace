import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import { createClient } from "@supabase/supabase-js";
import { categories } from "@/lib/data/categories";
import type { CategorySlug, ListingType } from "@/lib/types";

/**
 * Which listing types and categories exist right now and whether money changes hands.
 * Source of truth: public.platform_settings (migration 0007), editable at /admin.
 * The database enforces the same rules; the app only uses them to decide what to show.
 */
export interface PlatformSettings {
  paymentsEnabled: boolean;
  enabledListingTypes: ListingType[];
  hiddenCategorySlugs: CategorySlug[];
}

export const PLATFORM_SETTINGS_TAG = "platform-settings";

/** Launch defaults; also used when the settings row cannot be read. */
export const fallbackSettings: PlatformSettings = {
  paymentsEnabled: false,
  enabledListingTypes: ["exchange", "free"],
  hiddenCategorySlugs: ["services"],
};

const allTypes: ListingType[] = ["sell", "exchange", "free", "wanted"];

export async function getPlatformSettings(): Promise<PlatformSettings> {
  "use cache";
  cacheTag(PLATFORM_SETTINGS_TAG);
  cacheLife("minutes");

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !anonKey) return fallbackSettings;
  const supabase = createClient(url, anonKey, { auth: { autoRefreshToken: false, persistSession: false } });
  const { data, error } = await supabase
    .from("platform_settings")
    .select("payments_enabled,enabled_listing_types,hidden_category_slugs")
    .maybeSingle<{ payments_enabled: boolean; enabled_listing_types: string[]; hidden_category_slugs: string[] }>();
  if (error || !data) return fallbackSettings;

  const enabledListingTypes = allTypes.filter((type) => data.enabled_listing_types?.includes(type));
  return {
    paymentsEnabled: Boolean(data.payments_enabled) && enabledListingTypes.includes("sell"),
    enabledListingTypes: enabledListingTypes.length ? enabledListingTypes : fallbackSettings.enabledListingTypes,
    hiddenCategorySlugs: categories.map((c) => c.slug).filter((slug) => data.hidden_category_slugs?.includes(slug)),
  };
}

export const isListingTypeEnabled = (settings: PlatformSettings, type: ListingType) =>
  settings.enabledListingTypes.includes(type);

export const isCategoryEnabled = (settings: PlatformSettings, slug: CategorySlug) =>
  !settings.hiddenCategorySlugs.includes(slug);

export const visibleCategories = (settings: PlatformSettings) =>
  categories.filter((c) => isCategoryEnabled(settings, c.slug));

/** Prices are shown only for paid listing types while payments are on. */
export const showsPrices = (settings: PlatformSettings) => settings.paymentsEnabled;

export const isListingVisible = (settings: PlatformSettings, listing: { type: ListingType; category: CategorySlug }) =>
  isListingTypeEnabled(settings, listing.type) && isCategoryEnabled(settings, listing.category);
