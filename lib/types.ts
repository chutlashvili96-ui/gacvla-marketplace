/**
 * Core domain types.
 *
 * These mirror the planned Supabase/PostgreSQL schema (see docs/ARCHITECTURE.md)
 * so the sample data used in Phase 1 can be swapped for real queries without
 * touching the UI components.
 */

/** The four ways a listing can be offered. Stored as a Postgres enum. */
export type ListingType = "sell" | "exchange" | "free" | "wanted";

export type CategorySlug =
  | "electronics"
  | "phones"
  | "computers"
  | "furniture"
  | "home-garden"
  | "clothing"
  | "shoes"
  | "sports"
  | "gaming"
  | "baby-kids"
  | "pets"
  | "tools"
  | "books"
  | "music"
  | "services"
  | "free"
  | "other";

/** Lifecycle of a listing. Stored as a Postgres enum. */
export type ListingStatus = "draft" | "active" | "reserved" | "sold" | "expired" | "removed";

export type Condition = "new" | "like-new" | "used";

/** Unit for service prices, e.g. "30 ₾ / hour". */
export type PriceUnit = "item" | "hour" | "visit";

export interface Region {
  slug: string;
  name: string;
}

export interface City {
  slug: string;
  name: string;
  regionSlug: string;
}

export interface District {
  slug: string;
  name: string;
  citySlug: string;
}

export interface ListingLocation {
  citySlug: string;
  districtSlug?: string;
  /** Neighbourhood typed by the owner when it is not in the list. */
  districtCustom?: string;
}

export interface Listing {
  id: string;
  /** Permanent public number (migration 0028). Missing on sample listings. */
  number?: number;
  title: string;
  type: ListingType;
  category: CategorySlug;
  /** Price in GEL (whole lari). `null` = free, or price on request. */
  price: number | null;
  priceUnit?: PriceUnit;
  negotiable?: boolean;
  /** For exchange listings: what the owner would like in return. */
  exchangeFor?: string;
  condition?: Condition;
  location: ListingLocation;
  /** ISO 8601 timestamp. */
  createdAt: string;
  views: number;
  /** Public image URLs from Supabase Storage. Empty → illustrated placeholder. */
  images: string[];
  imageCount: number;
  ownerId?: string;
  /** Approximate coordinates (rounded to ~100 m), when the owner marked a place. */
  lat?: number;
  lng?: number;
  /** True when the point is only the district / city centre, not a pin set by the owner. */
  coordsEstimated?: boolean;
  description?: string;
  /** Missing on sample listings, which are always shown as active. */
  status?: ListingStatus;
  removedByAdmin?: boolean;
  /** Pinned ("გამორჩეული") until this ISO time; only set while the pin is still running (migration 0031). */
  pinnedUntil?: string;
}
