"use client";

import clsx from "clsx";
import { Heart } from "lucide-react";
import { useState } from "react";

interface FavoriteButtonProps {
  listingId: string;
  addLabel: string;
  removeLabel: string;
  className?: string;
}

/**
 * Visual toggle only in Phase 1 (state is not persisted).
 * Phase 2: wire to a `favorites` table via a Server Action; signed-out
 * users are sent to login.
 */
export function FavoriteButton({ listingId, addLabel, removeLabel, className }: FavoriteButtonProps) {
  const [saved, setSaved] = useState(false);

  return (
    <button
      type="button"
      data-listing-id={listingId}
      aria-pressed={saved}
      aria-label={saved ? removeLabel : addLabel}
      title={saved ? removeLabel : addLabel}
      onClick={(e) => {
        e.preventDefault();
        e.stopPropagation();
        setSaved((v) => !v);
      }}
      className={clsx(
        "grid size-9 place-items-center rounded-full bg-white/95 shadow-[0_1px_3px_rgb(28_34_48/0.16)] backdrop-blur transition-transform duration-150 hover:scale-105 active:scale-95",
        className,
      )}
    >
      <Heart
        className={clsx(
          "size-[18px] transition-colors",
          saved ? "fill-saperavi text-saperavi" : "text-ink-soft",
        )}
        strokeWidth={2}
      />
    </button>
  );
}
