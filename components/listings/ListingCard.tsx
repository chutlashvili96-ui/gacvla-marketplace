import clsx from "clsx";
import Link from "next/link";
import { ArrowRight, Camera, MapPin, Pin } from "lucide-react";
import { CardPinControls } from "./CardPinControls";
import { FavoriteButton } from "./FavoriteButton";
import { ListingMedia } from "./ListingMedia";
import { ListingTypeBadge, listingTypeStyles } from "./ListingTypeBadge";
import { formatListingPrice, formatPublished } from "@/lib/format";
import { formatLocation, getDistrict } from "@/lib/data/locations";
import { routes } from "@/lib/routes";
import type { Dictionary } from "@/lib/i18n";
import type { Listing } from "@/lib/types";

const priceColor = {
  sell: "text-ink",
  exchange: "text-exchange",
  free: "text-free",
  wanted: "text-wanted",
} as const;

interface ListingCardProps {
  listing: Listing;
  t: Dictionary;
  now: Date;
  className?: string;
}

export function ListingCard({ listing, t, now, className }: ListingCardProps) {
  const location = formatLocation(listing.location.citySlug, listing.location.districtSlug, listing.location.districtCustom);
  // Phones show the most specific place only ("ვაკე" instead of "თბილისი, ვაკე").
  const shortLocation =
    (listing.location.districtSlug && getDistrict(listing.location.districtSlug)?.name) || listing.location.districtCustom || location;
  const published = formatPublished(listing.createdAt, now, t);

  return (
    <article className={clsx("group relative overflow-hidden rounded-[28px] bg-paper shadow-soft transition-all duration-300 hover:-translate-y-0.5 hover:shadow-lift", className)}>
      <Link href={routes.listing(listing.id)} className="block focus-visible:outline-offset-[-3px]">
        <div className="relative m-2 overflow-hidden rounded-[22px]">
          <ListingMedia
            listing={listing}
            alt={listing.title}
            className="rounded-[22px] transition-transform duration-500 ease-out group-hover:scale-[1.03]"
          />
          <ListingTypeBadge
            type={listing.type}
            label={t.listingTypes[listing.type]}
            variant="overlay"
            className="absolute left-3 top-3"
          />
          {listing.pinnedUntil && (
            <span className="absolute bottom-3 left-3 inline-flex items-center gap-1 rounded-md bg-saperavi px-1.5 py-0.5 text-[11px] font-semibold text-white">
              <Pin className="size-3" aria-hidden="true" />
              {t.listing.featured}
            </span>
          )}
          {listing.imageCount > 1 && (
            <span className="absolute bottom-3 right-3 inline-flex items-center gap-1 rounded-md bg-ink/70 px-1.5 py-0.5 text-[11px] font-semibold text-white tabular backdrop-blur">
              <Camera className="size-3" aria-hidden="true" />
              {listing.imageCount}
              <span className="sr-only">{t.listing.photos}</span>
            </span>
          )}
        </div>

        <div>
          <h3 className="type-heading line-clamp-2 min-h-[2.5em] px-4 pt-4 text-[16px] font-semibold leading-[1.25] text-ink sm:px-5 sm:text-[17px]">
            {listing.title}
          </h3>
          <div className="mt-4 flex items-center justify-between gap-2 border-t border-line px-4 py-2.5 text-[13px] sm:px-5">
            <span className="truncate font-semibold text-ink">{t.categories[listing.category]}</span>
            <span className={clsx("tabular font-medium", priceColor[listing.type])}>
              {formatListingPrice(listing, t)}
              {listing.negotiable && listing.type === "sell" && (
                <span className="ml-1.5 hidden text-[11.5px] font-medium text-muted sm:inline">{t.listing.negotiable}</span>
              )}
            </span>
          </div>
          <div className="flex items-center justify-between gap-2 border-t border-line px-4 py-2.5 text-[12.5px] text-slate sm:px-5">
            <span className="flex min-w-0 items-center gap-1">
              <MapPin className="size-3.5 shrink-0" aria-hidden="true" />
              <span className="truncate">{shortLocation}</span>
            </span>
            <time dateTime={listing.createdAt} className="shrink-0 tabular">
              {published}
            </time>
          </div>
          <div className="flex items-center justify-between px-4 pb-4 pt-1 sm:px-5">
            <span className={clsx("h-[3px] w-10 rounded-full", listingTypeStyles[listing.type].dot)} aria-hidden="true" />
            <ArrowRight className="size-4 text-ink transition-transform duration-200 group-hover:translate-x-0.5" aria-hidden="true" />
          </div>
        </div>
      </Link>

      {/^[0-9a-f-]{36}$/i.test(listing.id) && <CardPinControls listingId={listing.id} pinned={Boolean(listing.pinnedUntil)} />}

      <FavoriteButton
        listingId={listing.id}
        addLabel={t.listing.addFavorite}
        removeLabel={t.listing.removeFavorite}
        className="absolute right-3 top-3"
      />
    </article>
  );
}
