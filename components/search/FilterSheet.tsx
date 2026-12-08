"use client";

import clsx from "clsx";
import Link from "next/link";
import { SlidersHorizontal, X } from "lucide-react";
import { useEffect, useState, type ReactNode } from "react";
import { buttonClasses } from "@/components/ui/Button";

interface FilterSheetProps {
  activeCount: number;
  clearHref: string;
  children: ReactNode;
}

/**
 * Wide screens: the filters sit in a wrapping row under the search bar, as before.
 * Phones: a "Filters" button opens them as a bottom sheet. The fields stay inside the
 * search form either way, so one submit sends everything.
 */
export function FilterSheet({ activeCount, clearHref, children }: FilterSheetProps) {
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") setOpen(false); };
    document.addEventListener("keydown", onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => { document.removeEventListener("keydown", onKey); document.body.style.overflow = prev; };
  }, [open]);

  return (
    <>
      <div className="flex items-center gap-3 sm:hidden">
        <button
          type="button"
          onClick={() => setOpen(true)}
          aria-haspopup="dialog"
          className={buttonClasses({ variant: "secondary", className: "rounded-full" })}
        >
          <SlidersHorizontal className="size-4" aria-hidden="true" />
          ფილტრები
          {activeCount > 0 && (
            <span className="grid h-5 min-w-5 place-items-center rounded-full bg-saperavi px-1.5 text-[11px] font-bold text-white tabular-nums">{activeCount}</span>
          )}
        </button>
        {activeCount > 0 && (
          <Link href={clearHref} className="text-[14px] font-medium text-slate underline-offset-4 hover:text-ink hover:underline">გასუფთავება</Link>
        )}
      </div>

      {open && (
        <button type="button" aria-label="დახურვა" tabIndex={-1} onClick={() => setOpen(false)} className="fixed inset-0 z-[1100] bg-graphite/45 sm:hidden" />
      )}

      <div
        role={open ? "dialog" : undefined}
        aria-modal={open ? true : undefined}
        aria-label="ფილტრები"
        className={clsx(
          "gap-2 sm:flex sm:flex-wrap",
          open
            ? "max-sm:fixed max-sm:inset-x-0 max-sm:bottom-0 max-sm:m-0! max-sm:z-[1200] max-sm:flex max-sm:max-h-[88dvh] max-sm:flex-col max-sm:overflow-y-auto max-sm:rounded-t-[28px] max-sm:bg-paper max-sm:px-5 max-sm:pt-5 max-sm:shadow-[0_-12px_40px_-8px_rgba(16,27,25,0.3)] max-sm:[&>*]:w-full"
            : "max-sm:hidden",
        )}
      >
        <div className="mb-1 flex items-center justify-between sm:hidden">
          <h2 className="type-heading text-lg text-ink">ფილტრები</h2>
          <button type="button" onClick={() => setOpen(false)} aria-label="დახურვა" className="grid size-10 place-items-center rounded-full text-slate ring-1 ring-line hover:text-ink">
            <X className="size-5" aria-hidden="true" />
          </button>
        </div>

        {children}

        <div className="sticky bottom-0 -mx-5 mt-2 flex items-center gap-3 border-t border-line bg-paper px-5 pt-3 pb-[max(1rem,env(safe-area-inset-bottom))] sm:hidden">
          <button type="submit" className={buttonClasses({ variant: "primary", className: "flex-1 rounded-full" })}>ჩვენება</button>
          <Link href={clearHref} className="text-[14px] font-medium text-slate underline-offset-4 hover:text-ink hover:underline">გასუფთავება</Link>
        </div>
      </div>
    </>
  );
}
