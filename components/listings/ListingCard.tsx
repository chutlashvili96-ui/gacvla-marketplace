import clsx from "clsx";
import Link from "next/link";
import { Camera, MapPin } from "lucide-react";
import { FavoriteButton } from "./FavoriteButton";
import { ListingMedia } from "./ListingMedia";
import { ListingTypeBadge } from "./ListingTypeBadge";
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
    <article className={clsx("group relative", className)}>
      <Link
        href={routes.listing(listing.id)}
        className="block rounded-[var(--radius-card)] focus-visible:outline-offset-4"
      >
        <div className="relative overflow-hidden rounded-[var(--radius-media)] ring-1 ring-inset ring-black/[0.04]">
          <ListingMedia
            listing={listing}
            alt={listing.title}
            className="transition-transform duration-300 ease-out group-hover:scale-[1.025]"
          />
          <ListingTypeBadge
            type={listing.type}
            label={t.listingTypes[listing.type]}
            variant="overlay"
            className="absolute left-2.5 top-2.5"
          />
          {listing.imageCount > 1 && (
            <span className="absolute bottom-2.5 right-2.5 inline-flex items-center gap-1 rounded-md bg-ink/70 px-1.5 py-0.5 text-[11px] font-semibold text-white tabular backdrop-blur">
              <Camera className="size-3" aria-hidden="true" />
              {listing.imageCount}
              <span className="sr-only">{t.listing.photos}</span>
            </span>
          )}
        </div>

        <div className="px-0.5 pt-3">
          <p
            className={clsx(
              "tabular text-[16.5px] font-bold leading-tight tracking-[-0.01em]",
              priceColor[listing.type],
            )}
          >
            {formatListingPrice(listing, t)}
            {listing.negotiable && listing.type === "sell" && (
              <span className="ml-1.5 hidden align-middle text-[11.5px] sm:inline font-medium tracking-normal text-muted">
                {t.listing.negotiable}
              </span>
            )}
          </p>
          <h3 className="mt-1 line-clamp-2 min-h-[2.7em] text-[14px] font-medium leading-[1.35] text-ink-soft group-hover:text-ink">
            {listing.title}
          </h3>
          <div className="mt-2 flex items-center justify-between gap-2 text-[12.5px] text-muted">
            <span className="flex min-w-0 items-center gap-1">
              <MapPin className="size-3.5 shrink-0" aria-hidden="true" />
              <span className="truncate sm:hidden">{shortLocation}</span>
              <span className="hidden truncate sm:inline">{location}</span>
            </span>
            <time dateTime={listing.createdAt} className="shrink-0 tabular">
              {published}
            </time>
          </div>
        </div>
      </Link>

      <FavoriteButton
        listingId={listing.id}
        addLabel={t.listing.addFavorite}
        removeLabel={t.listing.removeFavorite}
        className="absolute right-2.5 top-2.5"
      />
    </article>
  );
}
