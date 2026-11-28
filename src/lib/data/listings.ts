import type { Listing } from "@/lib/types";
import { sampleListings } from "./sample-listings";

/**
 * Data-access layer for listings.
 *
 * UI components call only these functions. In Phase 2 their bodies switch
 * to Supabase queries (same signatures, async already), so pages and
 * components stay unchanged.
 */

const byNewest = (a: Listing, b: Listing) =>
  b.createdAt.localeCompare(a.createdAt);

export async function getRecentListings(limit = 10): Promise<Listing[]> {
  return [...sampleListings].sort(byNewest).slice(0, limit);
}

export async function getPopularListings(limit = 10): Promise<Listing[]> {
  return [...sampleListings].sort((a, b) => b.views - a.views).slice(0, limit);
}

export async function getFreeListings(limit = 8): Promise<Listing[]> {
  return sampleListings
    .filter((l) => l.type === "free")
    .sort(byNewest)
    .slice(0, limit);
}

export async function getListingsInCity(
  citySlug: string,
  limit = 24,
): Promise<Listing[]> {
  return sampleListings
    .filter((l) => l.location.citySlug === citySlug)
    .sort(byNewest)
    .slice(0, limit);
}

export async function getListingById(id: string): Promise<Listing | undefined> {
  return sampleListings.find((l) => l.id === id);
}
