"use client";

import { useCallback, useRef, useState, type ReactNode } from "react";

/**
 * Pill of header links with a "liquid glass" highlight that glides to whichever
 * item the pointer (or keyboard focus) is on. Items opt in with `data-nav-item`.
 * The spring easing overshoots slightly so the glass stretches like a droplet.
 */
export function NavPill({ children, label }: { children: ReactNode; label: string }) {
  const rootRef = useRef<HTMLElement>(null);
  const [box, setBox] = useState<{ left: number; width: number } | null>(null);

  const moveTo = useCallback((target: EventTarget | null) => {
    const root = rootRef.current;
    const item = (target as HTMLElement | null)?.closest<HTMLElement>("[data-nav-item]");
    if (!root || !item || !root.contains(item)) return;
    setBox({ left: item.offsetLeft, width: item.offsetWidth });
  }, []);

  return (
    <nav
      ref={rootRef}
      aria-label={label}
      onPointerOver={(e) => moveTo(e.target)}
      onFocus={(e) => moveTo(e.target)}
      onPointerLeave={() => setBox(null)}
      onBlur={() => setBox(null)}
      className="relative mx-auto hidden items-center gap-0.5 rounded-full bg-graphite/[0.06] p-1 shadow-[inset_0_1px_2px_rgb(16_27_25/0.08)] backdrop-blur-xl lg:flex"
    >
      <span
        aria-hidden="true"
        className="nav-glass pointer-events-none absolute inset-y-1 left-0 rounded-full"
        style={{
          width: box?.width ?? 0,
          transform: `translateX(${box?.left ?? 0}px)`,
          opacity: box ? 1 : 0,
        }}
      />
      {children}
    </nav>
  );
}
