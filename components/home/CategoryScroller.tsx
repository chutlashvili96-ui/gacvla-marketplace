"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { categoryIcons } from "@/components/listings/category-icons";
import type { CategorySlug } from "@/lib/types";

export interface CategoryTile {
  slug: CategorySlug;
  label: string;
  href: string;
  tone: string;
  ink: string;
}

/**
 * Every category as a big coloured tile in a horizontal scroll-snap row.
 * Tiles tilt, shrink and straighten as they travel across the viewport
 * (CSS scroll-driven animation, see .tile-focus); arrows scroll one page.
 */
export function CategoryScroller({
  items,
  label,
  prevLabel,
  nextLabel,
}: {
  items: CategoryTile[];
  label: string;
  prevLabel: string;
  nextLabel: string;
}) {
  const ref = useRef<HTMLUListElement>(null);
  const [edge, setEdge] = useState({ start: true, end: false });

  const update = useCallback(() => {
    const el = ref.current;
    if (!el) return;
    setEdge({ start: el.scrollLeft <= 4, end: el.scrollLeft + el.clientWidth >= el.scrollWidth - 4 });
  }, []);

  useEffect(() => {
    update();
    const el = ref.current;
    window.addEventListener("resize", update);
    el?.addEventListener("scroll", update, { passive: true });
    return () => {
      window.removeEventListener("resize", update);
      el?.removeEventListener("scroll", update);
    };
  }, [update]);

  const page = (dir: 1 | -1) => {
    const el = ref.current;
    if (el) el.scrollBy({ left: dir * el.clientWidth * 0.8, behavior: "smooth" });
  };

  const arrow =
    "absolute top-1/2 z-10 hidden size-12 -translate-y-1/2 place-items-center rounded-full bg-paper text-ink shadow-lift ring-1 ring-line transition-opacity disabled:pointer-events-none disabled:opacity-0 lg:grid";

  return (
    <div className="relative">
      <ul
        ref={ref}
        aria-label={label}
        className="scrollbar-none flex snap-x snap-mandatory gap-4 overflow-x-auto px-[max(1rem,calc((100vw-1320px)/2+2rem))] py-10 sm:gap-6"
      >
        {items.map((c, i) => {
          const Icon = categoryIcons[c.slug];
          return (
            <li key={c.slug} className="w-[62%] shrink-0 snap-center sm:w-[260px]">
              <Link
                href={c.href}
                className="tile-focus group flex h-64 flex-col items-center justify-center gap-5 rounded-[36px] px-3 text-center shadow-lift sm:h-80"
                style={{ background: c.tone, color: c.ink, ["--tilt" as string]: i % 2 ? "4deg" : "-4deg" }}
              >
                <Icon className="size-20 transition-transform duration-300 group-hover:scale-110 sm:size-24" strokeWidth={1.2} aria-hidden="true" />
                <span className="text-[17px] font-semibold leading-tight text-ink sm:text-[19px]">{c.label}</span>
              </Link>
            </li>
          );
        })}
      </ul>
      <button type="button" aria-label={prevLabel} disabled={edge.start} onClick={() => page(-1)} className={`${arrow} left-4`}>
        <ChevronLeft className="size-5" />
      </button>
      <button type="button" aria-label={nextLabel} disabled={edge.end} onClick={() => page(1)} className={`${arrow} right-4`}>
        <ChevronRight className="size-5" />
      </button>
    </div>
  );
}
