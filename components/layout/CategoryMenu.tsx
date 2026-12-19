"use client";

import clsx from "clsx";
import Link from "next/link";
import { LayoutGrid, X } from "lucide-react";
import { useEffect, useId, useRef, useState } from "react";
import { categories } from "@/lib/data/categories";
import { categoryIcons } from "@/components/listings/category-icons";
import { routes } from "@/lib/routes";
import type { CategorySlug } from "@/lib/types";

interface CategoryMenuProps {
  labels: Record<CategorySlug, string>;
  triggerLabel: string;
  closeLabel: string;
  /** Visible categories (platform settings). Defaults to all. */
  slugs?: CategorySlug[];
}

/** "All categories" button + panel. Closes on Escape, outside click, or navigation. */
export function CategoryMenu({ labels, triggerLabel, closeLabel, slugs }: CategoryMenuProps) {
  const visible = slugs ? categories.filter((c) => slugs.includes(c.slug)) : categories;
  const [open, setOpen] = useState(false);
  const panelId = useId();
  const rootRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    const onClick = (e: MouseEvent) => {
      if (!rootRef.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("keydown", onKey);
    document.addEventListener("mousedown", onClick);
    return () => {
      document.removeEventListener("keydown", onKey);
      document.removeEventListener("mousedown", onClick);
    };
  }, [open]);

  return (
    <div ref={rootRef} className="static">
      <button
        type="button"
        data-nav-item
        aria-expanded={open}
        aria-controls={panelId}
        onClick={() => setOpen((v) => !v)}
        className={clsx(
          "relative z-10 flex h-9 shrink-0 items-center gap-2 whitespace-nowrap rounded-full pl-3 pr-3.5 text-[13.5px] font-semibold transition-colors",
          open ? "bg-graphite text-white" : "text-ink",
        )}
      >
        {open ? (
          <X className="size-4" aria-hidden="true" />
        ) : (
          <LayoutGrid className="size-4" aria-hidden="true" />
        )}
        {triggerLabel}
      </button>

      <div
        id={panelId}
        hidden={!open}
        className="glass-panel fixed inset-x-3 top-[88px] z-40 mx-auto max-w-[1320px] rounded-[32px] sm:inset-x-4"
        style={{ ["--glass" as string]: "154 233 228" }}
      >
        <div className="px-4 py-6 sm:px-6 lg:px-8">
          <ul className="grid grid-cols-2 gap-1 sm:grid-cols-3 lg:grid-cols-5">
            {visible.map((c) => {
              const Icon = categoryIcons[c.slug];
              return (
                <li key={c.slug}>
                  <Link
                    href={routes.category(c.slug)}
                    onClick={() => setOpen(false)}
                    className="glass-item flex items-center gap-3 rounded-[18px] p-2.5 text-[14px] font-medium text-ink-soft transition-all hover:text-ink"
                    style={{ ["--tone" as string]: c.tone }}
                  >
                    <span
                      className="grid size-9 shrink-0 place-items-center rounded-[9px]"
                      style={{ background: c.tone, color: c.ink }}
                    >
                      <Icon className="size-[18px]" strokeWidth={1.75} aria-hidden="true" />
                    </span>
                    {labels[c.slug]}
                  </Link>
                </li>
              );
            })}
          </ul>
          <button type="button" onClick={() => setOpen(false)} className="sr-only focus:not-sr-only">
            {closeLabel}
          </button>
        </div>
      </div>
    </div>
  );
}
