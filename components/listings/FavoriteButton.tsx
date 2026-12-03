"use client";

import clsx from "clsx";
import { Heart } from "lucide-react";
import { useState } from "react";
import { useFavorites } from "./FavoritesProvider";

interface FavoriteButtonProps {
  listingId: string;
  addLabel: string;
  removeLabel: string;
  className?: string;
}

/** Saves the listing to the signed-in user's favorites (persisted through FavoritesProvider). */
export function FavoriteButton({ listingId, addLabel, removeLabel, className }: FavoriteButtonProps) {
  const favorites = useFavorites();
  const [localSaved, setLocalSaved] = useState(false);
  const saved = favorites ? favorites.isSaved(listingId) : localSaved;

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
        if (favorites) void favorites.toggle(listingId);
        else setLocalSaved((v) => !v);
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
