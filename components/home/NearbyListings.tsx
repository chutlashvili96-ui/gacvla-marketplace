"use client";

import clsx from "clsx";
import { useState, type ReactNode } from "react";

interface NearbyItem {
  id: string;
  districtSlug?: string;
  node: ReactNode;
}

interface NearbyListingsProps {
  districts: { slug: string; name: string }[];
  items: NearbyItem[];
  /** Radius select + "around me" button (client component), shown in the same filter panel. */
  radius: ReactNode;
  emptyLabel: string;
  filterLabel: string;
}

/**
 * District filter for the "near you" section. Cards are rendered on the
 * server and passed in; this component only decides which ones to show.
 *
 * Phase 2: remember the visitor's district (cookie/profile) and optionally
 * use browser geolocation — always opt-in.
 */
export function NearbyListings({ districts, items, radius, emptyLabel, filterLabel }: NearbyListingsProps) {
  const [district, setDistrict] = useState<string | null>(null);
  const visible = district ? items.filter((i) => i.districtSlug === district) : items;

  const chip = (active: boolean) =>
    clsx(
      "h-9 shrink-0 rounded-full px-3.5 text-[13.5px] font-medium transition-colors",
      active ? "bg-graphite text-white ring-1 ring-graphite" : "bg-paper text-ink-soft ring-1 ring-line hover:text-ink hover:ring-line-strong",
    );

  return (
    <div>
      {/* One filter panel: district chips (tap again to clear) + radius around the visitor */}
      <div className="mb-8 grid gap-5 rounded-[28px] bg-paper p-4 shadow-soft ring-1 ring-line sm:p-5 lg:grid-cols-[1fr_auto] lg:items-end lg:gap-8">
        <div role="group" aria-label={filterLabel} className="min-w-0">
          <p className="mb-2 text-[13px] font-semibold text-ink-soft">უბანი</p>
          <div className="flex flex-wrap gap-2">
            {districts.map((d) => (
              <button
                key={d.slug}
                type="button"
                aria-pressed={district === d.slug}
                onClick={() => setDistrict(district === d.slug ? null : d.slug)}
                className={chip(district === d.slug)}
              >
                {d.name}
              </button>
            ))}
          </div>
        </div>
        <div className="lg:border-l lg:border-line lg:pl-8">{radius}</div>
      </div>

      {visible.length > 0 ? (
        <div className="grid grid-cols-2 gap-x-3 gap-y-7 sm:grid-cols-3 sm:gap-x-5 lg:grid-cols-4 xl:grid-cols-5">
          {visible.map((i) => (
            <div key={i.id}>{i.node}</div>
          ))}
        </div>
      ) : (
        <div className="flex min-h-40 items-center justify-center rounded-[var(--radius-card)] border border-dashed border-line-strong px-6 py-12 text-center">
          <p className="max-w-[44ch] text-[14.5px] leading-relaxed text-slate">{emptyLabel}</p>
        </div>
      )}
    </div>
  );
}
