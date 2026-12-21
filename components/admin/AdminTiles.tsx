"use client";

import type { ReactNode } from "react";

export interface AdminTile {
  id: string;
  label: string;
  value: string | number;
  icon: ReactNode;
  /** "r g b" colour triple of the glass tile. */
  rgb: string;
  attention?: boolean;
  /** Opens another page instead of unfolding a section. */
  href?: string;
}

/** Big coloured shortcuts at the top of the admin page: one tap unfolds the section and scrolls to it. */
export function AdminTiles({ tiles }: { tiles: AdminTile[] }) {
  function jump(e: React.MouseEvent, id: string) {
    const el = document.getElementById(id);
    if (!(el instanceof HTMLDetailsElement)) return;
    e.preventDefault();
    el.open = true;
    el.scrollIntoView({ behavior: "smooth", block: "start" });
    history.replaceState(null, "", `#${id}`);
  }
  return (
    <nav aria-label="სწრაფი გადასვლა" className="mt-8 grid grid-cols-2 gap-3 md:grid-cols-3 lg:grid-cols-5">
      {tiles.map((t) => (
        <a
          key={t.id}
          href={t.href ?? `#${t.id}`}
          target={t.href ? "_blank" : undefined}
          onClick={t.href ? undefined : (e) => jump(e, t.id)}
          style={{ "--glass": t.rgb } as React.CSSProperties}
          className="glass-panel group relative flex min-h-28 flex-col justify-between overflow-hidden rounded-[28px] p-4 transition-transform duration-200 hover:-translate-y-0.5"
        >
          <span className="flex items-center justify-between">
            <span className="grid size-10 place-items-center rounded-2xl bg-white/70 text-ink shadow-soft" aria-hidden="true">{t.icon}</span>
            <span className={`rounded-full px-2.5 py-1 text-sm font-bold ${t.attention ? "bg-danger text-white" : "bg-white/70 text-ink"}`}>{t.value}</span>
          </span>
          <span className="mt-3 text-[14px] font-bold leading-tight text-ink">{t.label}</span>
        </a>
      ))}
    </nav>
  );
}
