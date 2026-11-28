import type { Listing } from "@/lib/types";
import type { Dictionary } from "@/lib/i18n";

const numberFmt = new Intl.NumberFormat("ka-GE", { maximumFractionDigits: 0 });

/** 1150 → "1 150 ₾" (Georgian convention: symbol after the amount). */
export function formatGel(amount: number) {
  return `${numberFmt.format(amount)} ₾`;
}

/** The headline price text for a card, depending on listing type. */
export function formatListingPrice(listing: Listing, t: Dictionary) {
  const { type, price, priceUnit } = listing;

  if (type === "free") return t.listing.free;
  if (type === "exchange") return price ? `${t.listing.exchange} / ${formatGel(price)}` : t.listing.exchange;
  if (price == null) return t.listing.priceOnRequest;
  if (type === "wanted") return `${t.listing.budget}: ${formatGel(price)}`;

  const unit =
    priceUnit === "hour" ? ` ${t.listing.perHour}` : priceUnit === "visit" ? ` ${t.listing.perVisit}` : "";
  return `${formatGel(price)}${unit}`;
}

const MONTHS = [
  "იან", "თებ", "მარ", "აპრ", "მაი", "ივნ",
  "ივლ", "აგვ", "სექ", "ოქტ", "ნოე", "დეკ",
];

const pad = (n: number) => String(n).padStart(2, "0");

/**
 * Publication date as shown on cards:
 *  - today      → "დღეს, 14:20"
 *  - yesterday  → "გუშინ, 09:05"
 *  - older      → "24 ნოე"
 *
 * `now` is injected so rendering is deterministic (server = client).
 * Times are shown in Georgia's time zone (UTC+4, no DST).
 */
export function formatPublished(iso: string, now: Date, t: Dictionary) {
  const toTbilisi = (d: Date) => new Date(d.getTime() + 4 * 3_600_000);
  const date = toTbilisi(new Date(iso));
  const ref = toTbilisi(now);

  const dayIndex = (d: Date) => Math.floor(d.getTime() / 86_400_000);
  const diffDays = dayIndex(ref) - dayIndex(date);
  const time = `${pad(date.getUTCHours())}:${pad(date.getUTCMinutes())}`;

  if (diffDays === 0) return `${t.listing.today}, ${time}`;
  if (diffDays === 1) return `${t.listing.yesterday}, ${time}`;
  return `${date.getUTCDate()} ${MONTHS[date.getUTCMonth()]}`;
}
