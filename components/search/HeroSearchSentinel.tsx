"use client";

import { useEffect, useRef, type ReactNode } from "react";

/**
 * Marks the hero search as visible/hidden so the compact header search can
 * appear only once the hero search scrolls out of view (see globals.css).
 * Server-renders as visible, so the first paint is already correct.
 */
export function HeroSearchSentinel({ children }: { children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const observer = new IntersectionObserver(
      ([entry]) => {
        el.dataset.visible = String(entry.isIntersecting);
      },
      { rootMargin: "-72px 0px 0px 0px" },
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  return (
    <div ref={ref} data-hero-search="" data-visible="true">
      {children}
    </div>
  );
}
