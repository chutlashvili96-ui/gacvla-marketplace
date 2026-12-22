"use client";

import { useEffect, useState, useSyncExternalStore, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { MessageCircle, X } from "lucide-react";

const noopSubscribe = () => () => {};

/** A button that opens the listing chat in a pop-up. Opens by itself when there is a notice (e.g. a send error). */
export function ChatModal({ label, title, hasNotice, children }: { label: string; title: string; hasNotice?: boolean; children: ReactNode }) {
  const [open, setOpen] = useState(Boolean(hasNotice));
  const mounted = useSyncExternalStore(noopSubscribe, () => true, () => false);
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
      <button type="button" onClick={() => setOpen(true)} className="glass-btn mt-5 flex w-full items-center justify-center gap-2 rounded-full px-5 py-3 text-[15px] font-semibold">
        <MessageCircle className="size-5" aria-hidden="true" />{label}
      </button>
      {mounted && open && createPortal(
        <div className="fixed inset-0 z-[100] flex items-end justify-center bg-black/45 p-0 sm:items-center sm:p-4" onClick={(e) => { if (e.target === e.currentTarget) setOpen(false); }}>
          <div role="dialog" aria-modal="true" aria-label={title} className="max-h-[92dvh] w-full max-w-lg overflow-y-auto rounded-t-[28px] bg-white p-5 shadow-2xl sm:rounded-[28px]">
            <div className="flex items-start justify-between gap-3">
              <h2 className="type-heading text-lg text-ink">{title}</h2>
              <button type="button" onClick={() => setOpen(false)} aria-label="დახურვა" className="grid size-9 shrink-0 place-items-center rounded-full bg-mist text-ink hover:bg-line"><X className="size-5" aria-hidden="true" /></button>
            </div>
            {children}
          </div>
        </div>,
        document.body,
      )}
    </>
  );
}
