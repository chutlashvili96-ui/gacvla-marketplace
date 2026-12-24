"use client";

import { ChevronLeft, ChevronRight } from "lucide-react";
import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";

interface ListingRailProps {
  children: ReactNode;
  prevLabel: string;
  nextLabel: string;
  labelledBy?: string;
  /** Moves to the next page every N ms (wraps around); pauses while hovered, focused or touched. */
  autoAdvanceMs?: number;
}

/**
 * Horizontally scrolling row with snap points. Touch/trackpad scroll on all
 * devices; arrow buttons appear on desktop. Cards are server-rendered and
 * passed in as children.
 */
export function ListingRail({ children, prevLabel, nextLabel, labelledBy, autoAdvanceMs }: ListingRailProps) {
  const ref = useRef<HTMLDivElement>(null);
  const [edges, setEdges] = useState({ start: true, end: false });

  const update = useCallback(() => {
    const el = ref.current;
    if (!el) return;
    setEdges({
      start: el.scrollLeft <= 4,
      end: el.scrollLeft + el.clientWidth >= el.scrollWidth - 4,
    });
  }, []);

  useEffect(() => {
    update();
    const el = ref.current;
    if (!el) return;
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => ro.disconnect();
  }, [update]);

  const paused = useRef(false);
  useEffect(() => {
    if (!autoAdvanceMs) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const id = window.setInterval(() => {
      const el = ref.current;
      if (!el || paused.current || document.hidden) return;
      if (el.scrollWidth <= el.clientWidth + 4) return;
      const atEnd = el.scrollLeft + el.clientWidth >= el.scrollWidth - 4;
      el.scrollTo({ left: atEnd ? 0 : el.scrollLeft + el.clientWidth * 0.85, behavior: "smooth" });
    }, autoAdvanceMs);
    return () => window.clearInterval(id);
  }, [autoAdvanceMs]);

  const scrollBy = (dir: 1 | -1) => {
    const el = ref.current;
    if (!el) return;
    el.scrollBy({ left: dir * el.clientWidth * 0.85, behavior: "smooth" });
  };

  return (
    <div className="relative" onMouseEnter={() => { paused.current = true; }} onMouseLeave={() => { paused.current = false; }} onFocus={() => { paused.current = true; }} onBlur={() => { paused.current = false; }} onTouchStart={() => { paused.current = true; }} onTouchEnd={() => { window.setTimeout(() => { paused.current = false; }, 6000); }}>
      <div
        ref={ref}
        onScroll={update}
        role="region"
        aria-labelledby={labelledBy}
        tabIndex={0}
        className="scrollbar-none -mx-4 flex snap-x snap-mandatory gap-3 overflow-x-auto scroll-px-4 px-4 pb-2 sm:-mx-6 sm:gap-5 sm:scroll-px-6 sm:px-6 lg:mx-0 lg:scroll-px-0 lg:px-0"
      >
        {children}
      </div>

      <button
        type="button"
        onClick={() => scrollBy(-1)}
        aria-label={prevLabel}
        disabled={edges.start}
        className="absolute -left-4 top-[30%] hidden size-10 -translate-y-1/2 place-items-center rounded-full bg-paper text-ink shadow-lift ring-1 ring-line transition-opacity disabled:pointer-events-none disabled:opacity-0 lg:grid"
      >
        <ChevronLeft className="size-5" />
      </button>
      <button
        type="button"
        onClick={() => scrollBy(1)}
        aria-label={nextLabel}
        disabled={edges.end}
        className="absolute -right-4 top-[30%] hidden size-10 -translate-y-1/2 place-items-center rounded-full bg-paper text-ink shadow-lift ring-1 ring-line transition-opacity disabled:pointer-events-none disabled:opacity-0 lg:grid"
      >
        <ChevronRight className="size-5" />
      </button>
    </div>
  );
}
