import "server-only";
import { createClient } from "@supabase/supabase-js";
import type { Listing } from "@/lib/types";
import { sampleListings } from "./sample-listings";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { getPlatformSettings, isListingVisible } from "@/lib/platform-settings";
import { searchTokens } from "@/lib/search/tokens";
import { logError } from "@/lib/log";

/**
 * Data-access layer for listings.
 *
 * UI components call only these functions. In Phase 2 their bodies switch
 * to Supabase queries (same signatures, async already), so pages and
 * components stay unchanged.
 */

// "*" keeps the queries working whether or not newer optional columns (migration 0006+) exist yet.
const LISTING_COLUMNS = "*,listing_images(storage_path,position)";

/** Apply platform settings: hide disabled types/categories and drop prices while payments are off. */
async function applySettings(listings: Listing[]) {
  const settings = await getPlatformSettings();
  return listings
    .filter((listing) => isListingVisible(settings, listing))
    .map((listing) => (settings.paymentsEnabled ? listing : { ...listing, price: null, negotiable: false }));
}

/** Sample data only when Supabase is not configured at all (local development). */
const supabaseConfigured = () => Boolean(process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY);

const byNewest = (a: Listing, b: Listing) =>
  b.createdAt.localeCompare(a.createdAt);

interface ListingRow {
  id: string;
  listing_no?: number;
  owner_id: string;
  type: Listing["type"];
  category_slug: Listing["category"];
  title: string;
  description: string;
  price_gel: number | null;
  price_unit: Listing["priceUnit"];
  negotiable: boolean;
  exchange_for: string | null;
  condition: Listing["condition"];
  city_slug: string;
  district_slug: string | null;
  district_custom?: string | null;
  lat?: number | null;
  lng?: number | null;
  coords_estimated?: boolean | null;
  created_at: string;
  views: number;
  status?: Listing["status"];
  removed_by_admin?: boolean;
  pinned_until?: string | null;
  listing_images?: Array<{ storage_path: string; position?: number }>;
}

function publicPhotoUrl(path: string) {
  const baseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL?.replace(/\/$/, "");
  if (!baseUrl) return "";
  const safePath = path.split("/").map((part) => encodeURIComponent(part)).join("/");
  return `${baseUrl}/storage/v1/object/public/listing-images/${safePath}`;
}

function toListing(row: ListingRow): Listing {
  return {
    id: row.id,
    number: row.listing_no,
    ownerId: row.owner_id,
    title: row.title,
    description: row.description,
    type: row.type,
    category: row.category_slug,
    price: row.price_gel,
    priceUnit: row.price_unit ?? undefined,
    negotiable: row.negotiable,
    exchangeFor: row.exchange_for ?? undefined,
    condition: row.condition ?? undefined,
    location: { citySlug: row.city_slug, districtSlug: row.district_slug ?? undefined, districtCustom: row.district_custom ?? undefined },
    lat: row.lat ?? undefined,
    lng: row.lng ?? undefined,
    coordsEstimated: row.coords_estimated ?? false,
    createdAt: row.created_at,
    views: row.views,
    images: (row.listing_images ?? []).sort((a, b) => (a.position ?? 0) - (b.position ?? 0)).map((image) => publicPhotoUrl(image.storage_path)).filter(Boolean),
    imageCount: row.listing_images?.length ?? 0,
    status: row.status ?? "active",
    removedByAdmin: row.removed_by_admin ?? false,
    pinnedUntil: row.pinned_until && new Date(row.pinned_until).getTime() > Date.now() ? row.pinned_until : undefined,
  };
}

async function queryListings(options: { limit: number; type?: Listing["type"]; citySlug?: string; popular?: boolean }) {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !anonKey) return null;
  const supabase = createClient(url, anonKey, { auth: { autoRefreshToken: false, persistSession: false } });
  let query = supabase.from("listings")
    .select(LISTING_COLUMNS)
    .eq("status", "active");
  if (options.type) query = query.eq("type", options.type);
  if (options.citySlug) query = query.eq("city_slug", options.citySlug);
  query = options.popular ? query.order("views", { ascending: false }) : query.order("created_at", { ascending: false });
  const { data, error } = await query.limit(options.limit);
  if (error) {
    logError("Listing query failed", error);
    // In production show an empty state rather than fake listings.
    return supabaseConfigured() ? [] : null;
  }
  return applySettings((data ?? []).map((row) => toListing(row as unknown as ListingRow)));
}

export async function getRecentListings(limit = 10): Promise<Listing[]> {
  const rows = await queryListings({ limit });
  if (rows) return rows;
  return (await applySettings([...sampleListings])).sort(byNewest).slice(0, limit);
}

/** Listings an administrator pinned that are still running, most recently pinned first. Empty until migration 0031 is applied. */
export async function getPinnedListings(limit = 10): Promise<Listing[]> {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !anonKey) return [];
  const supabase = createClient(url, anonKey, { auth: { autoRefreshToken: false, persistSession: false } });
  const { data, error } = await supabase.from("listings")
    .select(LISTING_COLUMNS)
    .eq("status", "active")
    .eq("removed_by_admin", false)
    // The current time is not read before the query: during prerendering that is an error (cacheComponents).
    // Running pins sort before expired ones, and toListing() leaves pinnedUntil empty for an expired pin.
    .not("pinned_until", "is", null)
    .order("pinned_until", { ascending: false })
    .limit(limit * 3);
  if (error) {
    // 42703: the column does not exist yet (migration 0031 not applied).
    if (error.code !== "42703") logError("Pinned listings query failed", error);
    return [];
  }
  const running = (data ?? []).map((row) => toListing(row as unknown as ListingRow)).filter((listing) => listing.pinnedUntil);
  return (await applySettings(running)).slice(0, limit);
}

export async function getPopularListings(limit = 10): Promise<Listing[]> {
  const rows = await queryListings({ limit, popular: true });
  if (rows) return rows;
  return (await applySettings([...sampleListings])).sort((a, b) => b.views - a.views).slice(0, limit);
}

export async function getExchangeListings(limit = 8): Promise<Listing[]> {
  const rows = await queryListings({ limit, type: "exchange" });
  if (rows) return rows;
  return (await applySettings(sampleListings))
    .filter((l) => l.type === "exchange")
    .sort(byNewest)
    .slice(0, limit);
}

export async function getFreeListings(limit = 8): Promise<Listing[]> {
  const rows = await queryListings({ limit, type: "free" });
  if (rows) return rows;
  return (await applySettings(sampleListings))
    .filter((l) => l.type === "free")
    .sort(byNewest)
    .slice(0, limit);
}

export async function getListingsInCity(
  citySlug: string,
  limit = 24,
): Promise<Listing[]> {
  const rows = await queryListings({ limit, citySlug });
  if (rows) return rows.filter((listing) => listing.location.citySlug === citySlug);
  return (await applySettings(sampleListings))
    .filter((l) => l.location.citySlug === citySlug)
    .sort(byNewest)
    .slice(0, limit);
}

export async function getListingById(id: string): Promise<Listing | undefined> {
  if (/^[0-9a-f]{8}-[0-9a-f-]{27}$/i.test(id)) {
    const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
    if (url && anonKey) {
      const publicClient = createClient(url, anonKey, { auth: { autoRefreshToken: false, persistSession: false } });
      const { data, error } = await publicClient.from("listings")
        .select(LISTING_COLUMNS)
        .eq("id", id).maybeSingle();
      if (error) logError("Listing detail query failed", error);
      if (data) return toListing(data as unknown as ListingRow);
      const userClient = await createSupabaseServerClient();
      if (userClient) {
        const { data: ownedListing } = await userClient.from("listings")
          .select(LISTING_COLUMNS)
          .eq("id", id).maybeSingle();
        if (ownedListing) return toListing(ownedListing as unknown as ListingRow);
      }
    }
  }
  if (supabaseConfigured()) return undefined;
  return (await applySettings(sampleListings)).find((l) => l.id === id);
}

export interface SearchParams {
  q?: string;
  city?: string;
  category?: Listing["category"];
  type?: Listing["type"];
  district?: string;
  condition?: "new" | "like-new" | "used";
  minPrice?: number;
  maxPrice?: number;
  /** Published within the last day / week / month. */
  since?: "day" | "week" | "month";
  sort?: "new" | "old" | "popular" | "relevance" | "price_asc" | "price_desc";
  page?: number;
}

const SINCE_DAYS = { day: 1, week: 7, month: 30 } as const;
/** ISO timestamp for the "published within" filter (kept here: components may not call Date.now). */
export function sinceDate(since?: SearchParams["since"]): string | null {
  return since ? new Date(Date.now() - SINCE_DAYS[since] * 86_400_000).toISOString() : null;
}

export const SEARCH_PAGE_SIZE = 20;

/** Remove characters that have a special meaning in PostgREST filters. */
const cleanQuery = (q: string) => q.replace(/[,()%*\\:"']/g, " ").replace(/\s+/g, " ").trim().slice(0, 80);

/** Public search / category browsing with paging. Settings (types, categories, prices) are applied. */
export async function searchListings(params: SearchParams): Promise<{ items: Listing[]; total: number; page: number; pages: number; failed?: boolean }> {
  const page = Math.max(1, Math.floor(params.page ?? 1));
  const q = cleanQuery(params.q ?? "");
  const settings = await getPlatformSettings();
  const from = (page - 1) * SEARCH_PAGE_SIZE;

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (url && anonKey) {
    const supabase = createClient(url, anonKey, { auth: { autoRefreshToken: false, persistSession: false } });
    const tokens = searchTokens(q);
    const sort = params.sort === "relevance" && !tokens.length ? "new" : (params.sort ?? "new");
    // Preferred path: search_listings() (migration 0010) — word endings, title ranking, index.
    let { data, error, count } = await supabase
      .rpc("search_listings", {
        p_tokens: tokens,
        p_city: params.city ?? null,
        p_category: params.category ?? null,
        p_types: params.type ? [params.type] : settings.enabledListingTypes,
        p_hidden_categories: settings.hiddenCategorySlugs,
        p_sort: sort,
        p_district: params.district ?? null,
        p_condition: params.condition ?? null,
        p_min_price: params.minPrice ?? null,
        p_max_price: params.maxPrice ?? null,
        p_since: sinceDate(params.since),
      }, { count: "exact" })
      .select(LISTING_COLUMNS)
      .range(from, from + SEARCH_PAGE_SIZE - 1);
    if (error && (error.code === "PGRST202" || error.code === "42883")) {
      // Migration 0010 not applied yet: plain substring search so the site keeps working.
      let query = supabase.from("listings").select(LISTING_COLUMNS, { count: "exact" }).eq("status", "active");
      query = query.in("type", params.type ? [params.type] : settings.enabledListingTypes);
      if (settings.hiddenCategorySlugs.length) query = query.not("category_slug", "in", `(${settings.hiddenCategorySlugs.join(",")})`);
      if (params.category) query = query.eq("category_slug", params.category);
      if (params.city) query = query.eq("city_slug", params.city);
      if (params.district) query = query.eq("district_slug", params.district);
      if (params.condition) query = query.eq("condition", params.condition);
      if (params.minPrice != null) query = query.gte("price_gel", params.minPrice);
      if (params.maxPrice != null) query = query.lte("price_gel", params.maxPrice);
      const since = sinceDate(params.since);
      if (since) query = query.gte("created_at", since);
      if (q) query = query.or(`title.ilike.%${q}%,description.ilike.%${q}%`);
      query = sort === "popular" ? query.order("views", { ascending: false })
        : sort === "old" ? query.order("created_at", { ascending: true })
        : sort === "price_asc" ? query.order("price_gel", { ascending: true })
        : sort === "price_desc" ? query.order("price_gel", { ascending: false })
        : query.order("created_at", { ascending: false });
      ({ data, error, count } = await query.range(from, from + SEARCH_PAGE_SIZE - 1));
    }
    if (error) {
      logError("Search query failed", error);
      return { items: [], total: 0, page, pages: 1, failed: true };
    }
    const items = await applySettings((data ?? []).map((row: unknown) => toListing(row as unknown as ListingRow)));
    const total = count ?? items.length;
    return { items, total, page, pages: Math.max(1, Math.ceil(total / SEARCH_PAGE_SIZE)) };
  }

  const tokens = searchTokens(q);
  const all = (await applySettings(sampleListings))
    .filter((l) => !params.type || l.type === params.type)
    .filter((l) => !params.category || l.category === params.category)
    .filter((l) => !params.city || l.location.citySlug === params.city)
    .filter((l) => !params.district || l.location.districtSlug === params.district)
    .filter((l) => !params.condition || l.condition === params.condition)
    .filter((l) => params.minPrice == null || (l.price ?? 0) >= params.minPrice)
    .filter((l) => params.maxPrice == null || (l.price ?? 0) <= params.maxPrice)
    .filter((l) => tokens.every((t) => `${l.title} ${l.description ?? ""} ${l.exchangeFor ?? ""}`.toLowerCase().includes(t)))
    .sort(
      params.sort === "popular" ? (a, b) => b.views - a.views
        : params.sort === "old" ? (a, b) => byNewest(b, a)
        : params.sort === "price_asc" ? (a, b) => (a.price ?? 0) - (b.price ?? 0)
        : params.sort === "price_desc" ? (a, b) => (b.price ?? 0) - (a.price ?? 0)
        : byNewest,
    );
  return { items: all.slice(from, from + SEARCH_PAGE_SIZE), total: all.length, page, pages: Math.max(1, Math.ceil(all.length / SEARCH_PAGE_SIZE)) };
}

/** Listings a signed-in user saved, newest first. Uses the user's own session (RLS). */
export async function getFavoriteListings(): Promise<Listing[]> {
  const supabase = await createSupabaseServerClient();
  if (!supabase) return [];
  const { data, error } = await supabase
    .from("favorites")
    .select(`created_at,listings(${LISTING_COLUMNS})`)
    .order("created_at", { ascending: false })
    .limit(100);
  if (error) {
    logError("Favorites query failed", error);
    return [];
  }
  const rows = (data ?? []).flatMap((row) => {
    const l = (row as unknown as { listings: ListingRow | ListingRow[] | null }).listings;
    return Array.isArray(l) ? l : l ? [l] : [];
  });
  return applySettings(rows.filter((r) => (r.status ?? "active") === "active").map(toListing));
}

/** A user's active public listings (seller page). */
export async function getUserListings(ownerId: string): Promise<Listing[]> {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !anonKey) return [];
  const supabase = createClient(url, anonKey, { auth: { autoRefreshToken: false, persistSession: false } });
  const { data, error } = await supabase.from("listings").select(LISTING_COLUMNS)
    .eq("owner_id", ownerId).eq("status", "active").order("created_at", { ascending: false }).limit(60);
  if (error) {
    logError("Seller listings query failed", error);
    return [];
  }
  return applySettings((data ?? []).map((row) => toListing(row as unknown as ListingRow)));
}

export interface NearbyListing { listing: Listing; distanceKm: number }

/** Active listings within radiusKm of a point, nearest first (database function listings_nearby). */
export async function getNearbyListings(lat: number, lng: number, radiusKm: number, limit = 60, category?: string): Promise<NearbyListing[]> {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !anonKey) return [];
  const supabase = createClient(url, anonKey, { auth: { autoRefreshToken: false, persistSession: false } });
  const { data: hits, error } = await supabase.rpc("listings_nearby", { p_lat: lat, p_lng: lng, p_radius_km: radiusKm, p_limit: category ? 200 : limit });
  if (error) {
    logError("Nearby query failed", error);
    return [];
  }
  const rows = (hits ?? []) as Array<{ id: string; distance_km: number }>;
  if (!rows.length) return [];
  let listQuery = supabase.from("listings").select(LISTING_COLUMNS).in("id", rows.map((r) => r.id));
  if (category) listQuery = listQuery.eq("category_slug", category);
  const { data, error: listError } = await listQuery;
  if (listError) {
    logError("Nearby listing load failed", listError);
    return [];
  }
  const visible = await applySettings((data ?? []).map((row) => toListing(row as unknown as ListingRow)));
  const byId = new Map(visible.map((l) => [l.id, l]));
  return rows.flatMap((r) => { const listing = byId.get(r.id); return listing ? [{ listing, distanceKm: r.distance_km }] : []; }).slice(0, limit);
}

/** Other active listings in the same category (same city first), for the bottom of a listing page. */
export async function getSimilarListings(listing: Listing, limit = 4): Promise<Listing[]> {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !anonKey) return [];
  const supabase = createClient(url, anonKey, { auth: { autoRefreshToken: false, persistSession: false } });
  const { data, error } = await supabase.from("listings").select(LISTING_COLUMNS)
    .eq("status", "active").eq("category_slug", listing.category).neq("id", listing.id)
    .order("created_at", { ascending: false }).limit(24);
  if (error) {
    logError("Similar listings query failed", error);
    return [];
  }
  const items = await applySettings((data ?? []).map((row) => toListing(row as unknown as ListingRow)));
  const sameCity = (l: Listing) => (l.location.citySlug === listing.location.citySlug ? 0 : 1);
  return items.sort((a, b) => sameCity(a) - sameCity(b)).slice(0, limit);
}
