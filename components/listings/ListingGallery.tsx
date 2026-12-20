"use client";

import Image from "next/image";
import { useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";

/** Main photo with arrows and thumbnails. Arrow keys work when the gallery has focus. */
export function ListingGallery({ images, title }: { images: string[]; title: string }) {
  const [index, setIndex] = useState(0);
  const count = images.length;
  const go = (delta: number) => setIndex((i) => (i + delta + count) % count);
  return (
    <div className="mb-6" role="group" aria-label="ფოტოები" tabIndex={0}
      onKeyDown={(e) => { if (e.key === "ArrowRight") go(1); if (e.key === "ArrowLeft") go(-1); }}>
      <div className="relative aspect-[4/3] overflow-hidden rounded-[28px] bg-mist">
        <Image src={images[index]} alt={`${title} — ფოტო ${index + 1}`} fill sizes="(min-width: 1024px) 60vw, 100vw" className="object-contain" priority={index === 0} />
        {count > 1 && (
          <>
            <button type="button" onClick={() => go(-1)} aria-label="წინა ფოტო" className="absolute left-2 top-1/2 grid size-10 -translate-y-1/2 place-items-center rounded-full bg-white/90 text-ink shadow hover:bg-white"><ChevronLeft className="size-5" aria-hidden="true" /></button>
            <button type="button" onClick={() => go(1)} aria-label="შემდეგი ფოტო" className="absolute right-2 top-1/2 grid size-10 -translate-y-1/2 place-items-center rounded-full bg-white/90 text-ink shadow hover:bg-white"><ChevronRight className="size-5" aria-hidden="true" /></button>
            <span className="absolute bottom-2 right-2 rounded-full bg-black/60 px-2.5 py-1 text-xs font-semibold text-white">{index + 1} / {count}</span>
          </>
        )}
      </div>
      {count > 1 && (
        <ul className="mt-2 flex gap-2 overflow-x-auto pb-1">
          {images.map((src, i) => (
            <li key={src} className="shrink-0">
              <button type="button" onClick={() => setIndex(i)} aria-label={`ფოტო ${i + 1}`} aria-current={i === index} className={`relative block size-16 overflow-hidden rounded-lg bg-mist ring-2 ${i === index ? "ring-ink" : "ring-transparent"}`}>
                <Image src={src} alt="" fill sizes="64px" className="object-cover" />
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
