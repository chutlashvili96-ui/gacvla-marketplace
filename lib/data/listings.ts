import "server-only";
import { createClient } from "@supabase/supabase-js";
import type { Listing } from "@/lib/types";
import { sampleListings } from "./sample-listings";
import { createSupabaseServerClient } from "@/lib/supabase/server";

/**
 * Data-access layer for listings.
 *
 * UI components call only these functions. In Phase 2 their bodies switch
 * to Supabase queries (same signatures, async already), so pages and
 * components stay unchanged.
 */

const byNewest = (a: Listing, b: Listing) =>
  b.createdAt.localeCompare(a.createdAt);

interface ListingRow {
  id: string;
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
  created_at: string;
  views: number;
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
    location: { citySlug: row.city_slug, districtSlug: row.district_slug ?? undefined },
    createdAt: row.created_at,
    views: row.views,
    images: (row.listing_images ?? []).sort((a, b) => (a.position ?? 0) - (b.position ?? 0)).map((image) => publicPhotoUrl(image.storage_path)).filter(Boolean),
    imageCount: row.listing_images?.length ?? 0,
  };
}

async function queryListings(options: { limit: number; type?: Listing["type"]; citySlug?: string; popular?: boolean }) {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !anonKey) return null;
  const supabase = createClient(url, anonKey, { auth: { autoRefreshToken: false, persistSession: false } });
  let query = supabase.from("listings")
    .select("id,owner_id,type,category_slug,title,description,price_gel,price_unit,negotiable,exchange_for,condition,city_slug,district_slug,created_at,views,listing_images(storage_path,position)")
    .eq("status", "active");
  if (options.type) query = query.eq("type", options.type);
  if (options.citySlug) query = query.eq("city_slug", options.citySlug);
  query = options.popular ? query.order("views", { ascending: false }) : query.order("created_at", { ascending: false });
  const { data, error } = await query.limit(options.limit);
  if (error) {
    console.error("Listing query failed:", error.code);
    return null;
  }
  return (data ?? []).map((row) => toListing(row as unknown as ListingRow));
}

export async function getRecentListings(limit = 10): Promise<Listing[]> {
  const rows = await queryListings({ limit });
  if (rows) return rows;
  return [...sampleListings].sort(byNewest).slice(0, limit);
}

export async function getPopularListings(limit = 10): Promise<Listing[]> {
  const rows = await queryListings({ limit, popular: true });
  if (rows) return rows;
  return [...sampleListings].sort((a, b) => b.views - a.views).slice(0, limit);
}

export async function getFreeListings(limit = 8): Promise<Listing[]> {
  const rows = await queryListings({ limit, type: "free" });
  if (rows) return rows;
  return sampleListings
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
  return sampleListings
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
        .select("id,owner_id,type,category_slug,title,description,price_gel,price_unit,negotiable,exchange_for,condition,city_slug,district_slug,created_at,views,listing_images(storage_path,position)")
        .eq("id", id).maybeSingle();
      if (error) console.error("Listing detail query failed:", error.code);
      if (data) return toListing(data as unknown as ListingRow);
      const userClient = await createSupabaseServerClient();
      if (userClient) {
        const { data: ownedListing } = await userClient.from("listings")
          .select("id,owner_id,type,category_slug,title,description,price_gel,price_unit,negotiable,exchange_for,condition,city_slug,district_slug,created_at,views,listing_images(storage_path,position)")
          .eq("id", id).maybeSingle();
        if (ownedListing) return toListing(ownedListing as unknown as ListingRow);
      }
    }
  }
  return sampleListings.find((l) => l.id === id);
}
