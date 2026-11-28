import Image from "next/image";
import clsx from "clsx";
import { categoryBySlug } from "@/lib/data/categories";
import { categoryIcons } from "./category-icons";
import type { Listing } from "@/lib/types";

interface ListingMediaProps {
  listing: Listing;
  alt: string;
  className?: string;
  sizes?: string;
}

/**
 * Listing cover image. Until sellers upload photos (Phase 2, Supabase
 * Storage), listings without images get a calm category illustration
 * instead of a broken or stock photo.
 */
export function ListingMedia({
  listing,
  alt,
  className,
  sizes = "(min-width: 1280px) 240px, (min-width: 640px) 33vw, 50vw",
}: ListingMediaProps) {
  const cover = listing.images[0];
  const cat = categoryBySlug[listing.category];
  const Icon = categoryIcons[listing.category];

  return (
    <div
      className={clsx("relative aspect-[4/3] overflow-hidden", className)}
      style={cover ? undefined : { background: cat.tone }}
    >
      {cover ? (
        <Image src={cover} alt={alt} fill sizes={sizes} className="object-cover" />
      ) : (
        <div className="absolute inset-0 grid place-items-center" aria-hidden="true">
          <span
            className="absolute inset-0 opacity-[0.16]"
            style={{
              backgroundImage: `radial-gradient(${cat.ink} 1px, transparent 1.2px)`,
              backgroundSize: "14px 14px",
            }}
          />
          <span
            className="relative grid aspect-square w-[34%] max-w-24 place-items-center rounded-full bg-white/70"
            style={{ color: cat.ink }}
          >
            <Icon className="size-1/2" strokeWidth={1.4} />
          </span>
        </div>
      )}
    </div>
  );
}
