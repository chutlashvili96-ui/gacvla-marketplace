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
  const [progress, setProgress] = useState(0);
  const [dragging, setDragging] = useState(false);
  const drag = useRef({ active: false, startX: 0, startLeft: 0, moved: false });

  const update = useCallback(() => {
    const el = ref.current;
    if (!el) return;
    setEdge({ start: el.scrollLeft <= 4, end: el.scrollLeft + el.clientWidth >= el.scrollWidth - 4 });
    setProgress(el.scrollLeft / Math.max(1, el.scrollWidth - el.clientWidth));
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

  // Mouse drag-to-scroll (touch already scrolls natively). Snap is off while dragging.
  const onPointerDown = (e: React.PointerEvent<HTMLUListElement>) => {
    if (e.pointerType !== "mouse" || !ref.current) return;
    drag.current = { active: true, startX: e.clientX, startLeft: ref.current.scrollLeft, moved: false };
  };
  const onPointerMove = (e: React.PointerEvent<HTMLUListElement>) => {
    const d = drag.current;
    if (!d.active || !ref.current) return;
    const dx = e.clientX - d.startX;
    if (!d.moved && Math.abs(dx) > 6) {
      d.moved = true;
      setDragging(true);
    }
    if (d.moved) ref.current.scrollLeft = d.startLeft - dx;
  };
  const endDrag = () => {
    drag.current.active = false;
    setDragging(false);
  };

  const arrow =
    "absolute top-1/2 z-10 hidden size-12 -translate-y-1/2 place-items-center rounded-full bg-paper text-ink shadow-lift ring-1 ring-line transition-opacity disabled:pointer-events-none disabled:opacity-0 lg:grid";

  return (
    <div className="relative">
      <ul
        ref={ref}
        aria-label={label}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={endDrag}
        onPointerLeave={endDrag}
        onClickCapture={(e) => {
          if (drag.current.moved) {
            e.preventDefault();
            e.stopPropagation();
            drag.current.moved = false;
          }
        }}
        className={`category-row scrollbar-none flex gap-4 overflow-x-auto scroll-smooth px-[max(1rem,calc((100vw-1320px)/2+2rem))] py-14 sm:gap-8 ${
          dragging ? "cursor-grabbing snap-none select-none" : "cursor-grab snap-x snap-mandatory"
        }`}
      >
        {items.map((c, i) => {
          const Icon = categoryIcons[c.slug];
          return (
            <li key={c.slug} className="w-[66%] shrink-0 snap-center sm:w-[300px]">
              <Link
                href={c.href}
                draggable={false}
                className="tile-focus group flex h-72 flex-col items-center justify-center gap-6 rounded-[40px] px-3 text-center shadow-lift sm:h-[400px]"
                style={{ background: c.tone, color: c.ink, ["--tilt" as string]: i % 2 ? "4deg" : "-4deg" }}
              >
                <span className="tile-icon block"><Icon className="size-24 transition-transform duration-500 group-hover:scale-110 sm:size-32" strokeWidth={1.1} aria-hidden="true" /></span>
                <span className="text-[18px] font-semibold leading-tight text-ink sm:text-[22px]">{c.label}</span>
              </Link>
            </li>
          );
        })}
      </ul>
      <div className="mx-auto mt-2 h-1.5 w-40 overflow-hidden rounded-full bg-line-strong/60" aria-hidden="true">
        <div className="h-full w-1/4 rounded-full bg-graphite transition-transform duration-150" style={{ transform: `translateX(${progress * 300}%)` }} />
      </div>
      <button type="button" aria-label={prevLabel} disabled={edge.start} onClick={() => page(-1)} className={`${arrow} left-4`}>
        <ChevronLeft className="size-5" />
      </button>
      <button type="button" aria-label={nextLabel} disabled={edge.end} onClick={() => page(1)} className={`${arrow} right-4`}>
        <ChevronRight className="size-5" />
      </button>
    </div>
  );
}
