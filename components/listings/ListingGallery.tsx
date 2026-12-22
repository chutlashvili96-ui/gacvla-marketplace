"use client";

import Image from "next/image";
import { useEffect, useState, useSyncExternalStore } from "react";
import { createPortal } from "react-dom";
import { ChevronLeft, ChevronRight, X, ZoomIn } from "lucide-react";

const noopSubscribe = () => () => {};

/** Small preview photo with thumbnails; click opens a large lightbox. Arrow keys / Esc work in the lightbox. */
export function ListingGallery({ images, title }: { images: string[]; title: string }) {
  const [index, setIndex] = useState(0);
  const [open, setOpen] = useState(false);
  const mounted = useSyncExternalStore(noopSubscribe, () => true, () => false);
  const count = images.length;
  const go = (delta: number) => setIndex((i) => (i + delta + count) % count);
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
      if (e.key === "ArrowRight") setIndex((i) => (i + 1) % count);
      if (e.key === "ArrowLeft") setIndex((i) => (i - 1 + count) % count);
    };
    document.addEventListener("keydown", onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => { document.removeEventListener("keydown", onKey); document.body.style.overflow = prev; };
  }, [open, count]);

  const navBtn = "absolute top-1/2 grid size-11 -translate-y-1/2 place-items-center rounded-full bg-white/90 text-ink shadow hover:bg-white";
  return (
    <div className="mb-6" role="group" aria-label="ფოტოები">
      <button type="button" onClick={() => setOpen(true)} aria-label="ფოტოს გადიდება" className="group relative block aspect-[4/3] w-full max-w-[280px] cursor-zoom-in overflow-hidden rounded-[22px] bg-mist">
        <Image src={images[index]} alt={`${title} — ფოტო ${index + 1}`} fill sizes="280px" className="object-contain" priority={index === 0} />
        <span className="absolute bottom-2 right-2 grid size-8 place-items-center rounded-full bg-black/55 text-white"><ZoomIn className="size-4" aria-hidden="true" /></span>
      </button>
      {count > 1 && (
        <ul className="mt-2 flex max-w-full gap-2 overflow-x-auto pb-1">
          {images.map((src, i) => (
            <li key={src} className="shrink-0">
              <button type="button" onClick={() => setIndex(i)} aria-label={`ფოტო ${i + 1}`} aria-current={i === index} className={`relative block size-12 overflow-hidden rounded-lg bg-mist ring-2 ${i === index ? "ring-ink" : "ring-transparent"}`}>
                <Image src={src} alt="" fill sizes="48px" className="object-cover" />
              </button>
            </li>
          ))}
        </ul>
      )}
      {mounted && open && createPortal(
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/85 p-4" role="dialog" aria-modal="true" aria-label={title} onClick={(e) => { if (e.target === e.currentTarget) setOpen(false); }}>
          <div className="relative h-[85dvh] w-full max-w-5xl" onClick={(e) => { if (e.target === e.currentTarget) setOpen(false); }}>
            <Image src={images[index]} alt={`${title} — ფოტო ${index + 1}`} fill sizes="100vw" className="pointer-events-none object-contain" />
          </div>
          <button type="button" onClick={() => setOpen(false)} aria-label="დახურვა" className="absolute right-4 top-4 grid size-11 place-items-center rounded-full bg-white/90 text-ink shadow hover:bg-white"><X className="size-5" aria-hidden="true" /></button>
          {count > 1 && (
            <>
              <button type="button" onClick={() => go(-1)} aria-label="წინა ფოტო" className={`${navBtn} left-4`}><ChevronLeft className="size-5" aria-hidden="true" /></button>
              <button type="button" onClick={() => go(1)} aria-label="შემდეგი ფოტო" className={`${navBtn} right-4`}><ChevronRight className="size-5" aria-hidden="true" /></button>
              <span className="absolute bottom-4 left-1/2 -translate-x-1/2 rounded-full bg-black/60 px-3 py-1 text-sm font-semibold text-white">{index + 1} / {count}</span>
            </>
          )}
        </div>,
        document.body,
      )}
    </div>
  );
}
