"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import type { CSSProperties, ReactNode } from "react";

export interface AdminTile {
  id: string;
  label: string;
  value: string | number;
  icon: ReactNode;
  /** "r g b" colour triple of the glass tile. */
  rgb: string;
  attention?: boolean;
  /** Opens another page instead of showing a panel. */
  href?: string;
}

/**
 * Coloured tiles that work as tabs: tapping one shows only its panel (an element
 * with class "admin-panel" and the same id) below and hides the others.
 * Without JavaScript every panel simply stays visible.
 */
export function AdminTiles({ tiles, initial }: { tiles: AdminTile[]; initial: string }) {
  const [picked, setPicked] = useState<string | null>(null);
  const hash = useSyncExternalStore(
    (cb) => { window.addEventListener("hashchange", cb); return () => window.removeEventListener("hashchange", cb); },
    () => decodeURIComponent(window.location.hash.slice(1)),
    () => "",
  );
  const active = picked ?? (tiles.some((t) => t.id === hash && !t.href) ? hash : initial);

  useEffect(() => {
    document.querySelectorAll<HTMLElement>(".admin-panel").forEach((el) => { el.hidden = el.id !== active; });
  }, [active]);

  function pick(e: React.MouseEvent, id: string) {
    e.preventDefault();
    setPicked(id);
    history.replaceState(null, "", `#${id}`);
  }

  return (
    <nav aria-label="სექციები" className="mt-8 grid grid-cols-2 gap-3 md:grid-cols-3 lg:grid-cols-5">
      {tiles.map((t) => {
        const on = !t.href && t.id === active;
        return (
          <a
            key={t.id}
            href={t.href ?? `#${t.id}`}
            target={t.href ? "_blank" : undefined}
            aria-current={on ? "true" : undefined}
            onClick={t.href ? undefined : (e) => pick(e, t.id)}
            style={{ "--glass": t.rgb } as CSSProperties}
            className={`glass-panel relative flex min-h-28 flex-col justify-between overflow-hidden rounded-[28px] p-4 transition-all duration-200 hover:-translate-y-0.5 ${on ? "ring-2 ring-ink/70 ring-offset-2 ring-offset-transparent" : "opacity-90"}`}
          >
            <span className="flex items-center justify-between">
              <span className="grid size-10 place-items-center rounded-2xl bg-white/70 text-ink shadow-soft" aria-hidden="true">{t.icon}</span>
              <span className={`rounded-full px-2.5 py-1 text-sm font-bold ${t.attention ? "bg-danger text-white" : "bg-white/70 text-ink"}`}>{t.value}</span>
            </span>
            <span className="mt-3 text-[14px] font-bold leading-tight text-ink">{t.label}</span>
          </a>
        );
      })}
    </nav>
  );
}
