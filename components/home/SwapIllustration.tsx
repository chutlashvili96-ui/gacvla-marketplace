import Link from "next/link";
import { ArrowLeftRight } from "lucide-react";
import { ListingMedia } from "@/components/listings/ListingMedia";
import { ListingTypeBadge } from "@/components/listings/ListingTypeBadge";
import { formatLocation } from "@/lib/data/locations";
import type { Dictionary } from "@/lib/i18n";
import { routes } from "@/lib/routes";
import type { Listing } from "@/lib/types";

/**
 * Hero visual: two items facing each other across a swap control — the one
 * thing a classifieds site in Georgia rarely makes first-class.
 */
export function SwapIllustration({
  t,
  give,
  get,
}: {
  t: Dictionary;
  give: Listing;
  get: Listing;
}) {
  return (
    <figure aria-label={t.hero.swapLabel} className="relative mx-auto max-w-[460px]">
      <div className="relative h-[380px]">
        <MiniCard t={t} listing={give} className="absolute left-0 top-4 w-[58%] " />
        <MiniCard t={t} listing={get} className="absolute bottom-2 right-0 w-[58%] " />
        <span className="absolute left-1/2 top-1/2 z-10 grid size-16 -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full bg-exchange text-white shadow-[0_10px_30px_-8px_rgb(8_127_91/0.5)] ring-[6px] ring-paper">
          <ArrowLeftRight className="size-7" strokeWidth={2.2} aria-hidden="true" />
        </span>
      </div>
      <figcaption className="mt-4 text-center text-[13.5px] text-white/60">
        {t.hero.swapCaption}
      </figcaption>
    </figure>
  );
}

/** Hero block with real pinned listings (one or two), each linking to its page. */
export function FeaturedShowcase({ t, listings }: { t: Dictionary; listings: Listing[] }) {
  const [first, second] = listings;
  return (
    <figure aria-label={t.hero.featuredLabel} className="relative mx-auto max-w-[460px]">
      <div className="relative h-[380px]">
        {second ? (
          <>
            <MiniCard t={t} listing={first} href className="absolute left-0 top-4 w-[58%]" />
            <MiniCard t={t} listing={second} href className="absolute bottom-2 right-0 w-[58%]" />
          </>
        ) : (
          <MiniCard t={t} listing={first} href className="absolute left-1/2 top-1/2 w-[66%] -translate-x-1/2 -translate-y-1/2" />
        )}
      </div>
      <figcaption className="mt-4 text-center text-[13.5px] text-white/60">{t.hero.featuredCaption}</figcaption>
    </figure>
  );
}

function MiniCard({ t, listing, className, href }: { t: Dictionary; listing: Listing; className?: string; href?: boolean }) {
  const card = (
    <>
      <div className="relative overflow-hidden rounded-[11px]">
        <ListingMedia listing={listing} alt="" />
        <ListingTypeBadge
          type={listing.type}
          label={t.listingTypes[listing.type]}
          variant="overlay"
          className="absolute left-2 top-2"
        />
      </div>
      <div className="px-1 pb-1 pt-2.5">
        <p className="line-clamp-1 text-[13.5px] font-semibold text-ink">{listing.title}</p>
        <p className="mt-0.5 text-[12px] text-muted">
          {formatLocation(listing.location.citySlug, listing.location.districtSlug)}
        </p>
      </div>
    </>
  );
  const box = `block rounded-[24px] bg-paper p-3 shadow-lift ring-1 ring-line ${className ?? ""}`;
  return href ? (
    <Link href={routes.listing(listing.id)} className={`${box} transition-transform hover:-translate-y-0.5`}>{card}</Link>
  ) : (
    <div className={box}>{card}</div>
  );
}
