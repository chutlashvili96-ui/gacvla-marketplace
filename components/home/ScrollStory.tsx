"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { ArrowLeftRight, Camera, Check, MessageCircle, Star } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { Container } from "@/components/ui/Container";
import { ListingMedia } from "@/components/listings/ListingMedia";
import { routes } from "@/lib/routes";
import type { Listing } from "@/lib/types";

interface Step {
  key: string;
  label: string;
  kicker: string;
  title: string;
  body: string;
  /** Panel background; the pill and text stay the same on all of them. */
  bg: string;
  /** Illustration; shows real pinned listings in the first two steps when there are any. */
  visual: (pinned: Listing[], tick: number) => ReactNode;
}

/** A pinned listing shown inside a story panel; links to the listing. The whole photo is visible (no cropping). */
function PinnedCard({ listing, compact = false }: { listing: Listing; compact?: boolean }) {
  const cover = listing.images[0];
  return (
    <Link href={routes.listing(listing.id)} className={`block glass-card rounded-3xl p-3 transition-transform hover:-translate-y-0.5 ${compact ? "min-w-0 flex-1" : "w-full max-w-[300px]"}`}>
      {cover ? (
        <div className="relative aspect-[4/3] overflow-hidden rounded-2xl bg-white">
          <Image src={cover} alt={listing.title} fill sizes="300px" className="object-contain" />
        </div>
      ) : (
        <ListingMedia listing={listing} alt={listing.title} className="rounded-2xl" sizes="300px" />
      )}
      <p className={`mt-2 line-clamp-1 px-1 font-semibold text-ink ${compact ? "text-[12.5px]" : "text-[14.5px]"}`}>{listing.title}</p>
    </Link>
  );
}

const steps: Step[] = [
  {
    key: "post",
    label: "დადე",
    kicker: "ნაბიჯი 1",
    title: "დადე განცხადება ერთ წუთში",
    body: "ატვირთე ფოტო, დაწერე რა გაქვს და რა გინდა სანაცვლოდ. ან აჩუქე, თუ ახალი პატრონი გჭირდება.",
    bg: "#f3d54e",
    visual: (pinned, tick) => pinned.length > 0 ? <PinnedCard key={tick} listing={pinned[tick % pinned.length]} /> : (
      <div className="w-full max-w-sm glass-card rounded-3xl p-4">
        <div className="grid h-36 place-items-center rounded-2xl bg-mist text-slate">
          <Camera className="size-8" aria-hidden="true" />
        </div>
        <div className="mt-3 h-3 w-2/3 rounded-full bg-line-strong" />
        <div className="mt-2 h-3 w-1/2 rounded-full bg-line" />
        <div className="mt-4 flex gap-2">
          <span className="rounded-full bg-saperavi-tint px-3 py-1 text-[12.5px] font-semibold text-saperavi">გაცვლა</span>
          <span className="rounded-full bg-mist px-3 py-1 text-[12.5px] font-medium text-ink-soft">თბილისი</span>
        </div>
      </div>
    ),
  },
  {
    key: "offer",
    label: "შესთავაზე",
    kicker: "ნაბიჯი 2",
    title: "შესთავაზე შენი ნივთი სანაცვლოდ",
    body: "აირჩიე განცხადება, მიუთითე რას სთავაზობ და მიწერე მფლობელს. კონტაქტი იმალება, სანამ თავად არ ჩართავ.",
    bg: "#9ae9e4",
    visual: (pinned, tick) => pinned.length > 0 ? (
      <div key={tick} className="flex w-full max-w-md items-center gap-3">
        <PinnedCard compact listing={pinned[(2 * tick) % pinned.length]} />
        <span className="grid size-11 shrink-0 place-items-center rounded-full bg-graphite text-white">
          <ArrowLeftRight className="size-5" aria-hidden="true" />
        </span>
        <PinnedCard compact listing={pinned[(2 * tick + 1) % pinned.length]} />
      </div>
    ) : (
      <div className="flex w-full max-w-sm items-center gap-3">
        <div className="flex-1 glass-card rounded-3xl p-3">
          <div className="h-20 rounded-2xl bg-saperavi-tint" />
          <p className="mt-2 text-[12.5px] font-semibold text-ink">შენი ნივთი</p>
        </div>
        <span className="grid size-11 shrink-0 place-items-center rounded-full bg-graphite text-white">
          <ArrowLeftRight className="size-5" aria-hidden="true" />
        </span>
        <div className="flex-1 glass-card rounded-3xl p-3">
          <div className="h-20 rounded-2xl bg-cloud" />
          <p className="mt-2 text-[12.5px] font-semibold text-ink">მისი ნივთი</p>
        </div>
      </div>
    ),
  },
  {
    key: "deal",
    label: "შეთანხმდით",
    kicker: "ნაბიჯი 3",
    title: "შეთანხმდით და შეაფასეთ ერთმანეთი",
    body: "გარიგებას ორივე მხარე ადასტურებს. შემდეგ შეფასება პროფილზე ჩანს და შემდეგ მომხმარებელს ენდობა.",
    bg: "#d9d2ff",
    visual: () => (
      <div className="w-full max-w-sm space-y-3">
        <div className="flex items-center gap-3 glass-card rounded-3xl p-4">
          <span className="grid size-9 place-items-center rounded-full bg-saperavi text-white"><MessageCircle className="size-4" aria-hidden="true" /></span>
          <p className="text-[14px] font-medium text-ink">&ldquo;ხვალ 18:00-ზე გამოგივლი&rdquo;</p>
        </div>
        <div className="flex items-center gap-3 glass-card rounded-3xl p-4">
          <span className="grid size-9 place-items-center rounded-full bg-graphite text-white"><Check className="size-4" aria-hidden="true" /></span>
          <p className="text-[14px] font-medium text-ink">გარიგება დადასტურდა</p>
        </div>
        <div className="flex w-fit items-center gap-1 glass-card rounded-full px-4 py-2">
          {[0, 1, 2, 3, 4].map((i) => <Star key={i} className="size-4 fill-[#f5b301] text-[#f5b301]" aria-hidden="true" />)}
        </div>
      </div>
    ),
  },
];

/** Height of the sticky site header (12px offset + 64px floating bar, rounded). */
const HEADER_H = 88;

const clamp = (n: number, min = 0, max = 1) => Math.min(max, Math.max(min, n));

/**
 * Scroll-driven story: on large screens the stage sticks while you scroll,
 * the panel grows to full width and its colour/content change per step, and a
 * dark pill shows progress. On small screens (and with reduced motion) the same
 * three steps are plain stacked cards.
 */
export function ScrollStory({ pinned = [] }: { pinned?: Listing[] }) {
  const sectionRef = useRef<HTMLElement>(null);
  const [step, setStep] = useState(0);
  const [grow, setGrow] = useState(1);
  const [enhanced, setEnhanced] = useState(false);
  // Pinned listings in the visuals rotate every 4 seconds (not with reduced motion).
  const [tick, setTick] = useState(0);
  useEffect(() => {
    if (pinned.length < 2 || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const id = window.setInterval(() => { if (!document.hidden) setTick((n) => n + 1); }, 4000);
    return () => window.clearInterval(id);
  }, [pinned.length]);
  const btnRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const [pillBox, setPillBox] = useState({ left: 0, width: 0 });

  // The glass highlight slides to the active step button.
  useEffect(() => {
    const b = btnRefs.current[step];
    if (b) setPillBox({ left: b.offsetLeft, width: b.offsetWidth });
  }, [step, enhanced]);

  useEffect(() => {
    const mq = window.matchMedia("(min-width: 1024px) and (prefers-reduced-motion: no-preference)");
    let raf = 0;

    const update = () => {
      raf = 0;
      const el = sectionRef.current;
      if (!el || !mq.matches) return;
      const rect = el.getBoundingClientRect();
      const span = rect.height - (window.innerHeight - HEADER_H);
      const p = clamp((HEADER_H - rect.top) / Math.max(span, 1));
      setStep(Math.min(steps.length - 1, Math.floor(p * steps.length)));
      // The panel grows from 88% to full width during the first 12% of the scroll.
      setGrow(0.88 + 0.12 * clamp(p / 0.12));
    };
    const onScroll = () => {
      if (!raf) raf = requestAnimationFrame(update);
    };
    const onChange = () => {
      setEnhanced(mq.matches);
      if (mq.matches) update();
    };

    onChange();
    mq.addEventListener("change", onChange);
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    return () => {
      mq.removeEventListener("change", onChange);
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
      if (raf) cancelAnimationFrame(raf);
    };
  }, []);

  const goTo = (i: number) => {
    const el = sectionRef.current;
    if (!el) return;
    const span = el.offsetHeight - (window.innerHeight - HEADER_H);
    const top = el.getBoundingClientRect().top + window.scrollY - HEADER_H;
    window.scrollTo({ top: top + (span * (i + 0.5)) / steps.length, behavior: "smooth" });
  };

  const current = steps[step];

  return (
    <section ref={sectionRef} aria-labelledby="story-title" className={enhanced ? "relative h-[330vh]" : "py-12 sm:py-20"}>
      {enhanced ? (
        <div className="sticky top-[88px] grid h-[calc(100dvh-88px)] place-items-center overflow-hidden px-4">
          <div
            className="relative flex h-[calc(100%-1.5rem)] w-full max-w-[1280px] items-center overflow-hidden rounded-[40px] px-14 transition-colors duration-500"
            style={{ backgroundColor: current.bg, transform: `scale(${grow})` }}
          >
            <h2 id="story-title" className="sr-only">როგორ მუშაობს გაცვლა-გამოცვლა</h2>
            {steps.map((s, i) => (
              <div
                key={s.key}
                aria-hidden={i !== step}
                className={`absolute inset-0 grid grid-cols-2 items-center gap-12 px-16 transition-all duration-500 ${
                  i === step ? "translate-y-0 opacity-100" : i < step ? "-translate-y-6 opacity-0" : "translate-y-6 opacity-0"
                }`}
              >
                <div>
                  <p className="text-[13px] font-semibold uppercase tracking-wide text-ink/60">{s.kicker}</p>
                  <h3 className="type-display mt-3 max-w-[16ch] text-[3.2rem] text-ink">{s.title}</h3>
                  <p className="mt-5 max-w-[40ch] text-[17px] leading-relaxed text-ink/75">{s.body}</p>
                </div>
                <div className="flex justify-center">{s.visual(pinned, tick)}</div>
              </div>
            ))}
            <nav
              aria-label="ნაბიჯები"
              className="absolute bottom-7 left-1/2 flex -translate-x-1/2 gap-1 rounded-full bg-graphite p-1.5"
            >
              <span
                aria-hidden="true"
                className="pointer-events-none absolute inset-y-1.5 left-0 rounded-full bg-white transition-[transform,width] duration-500 ease-[cubic-bezier(0.34,1.35,0.5,1)]"
                style={{ width: pillBox.width, transform: `translateX(${pillBox.left}px)`, opacity: pillBox.width ? 1 : 0 }}
              />
              {steps.map((s, i) => (
                <button
                  key={s.key}
                  ref={(el) => {
                    btnRefs.current[i] = el;
                  }}
                  type="button"
                  onClick={() => goTo(i)}
                  aria-current={i === step ? "step" : undefined}
                  className={`relative z-10 h-9 rounded-full px-5 text-[13.5px] font-semibold transition-colors ${
                    i === step ? "text-ink" : "text-white/80 hover:text-white"
                  }`}
                >
                  {s.label}
                </button>
              ))}
            </nav>
          </div>
        </div>
      ) : (
        <Container>
          <h2 id="story-title" className="type-display max-w-[20ch] text-[2rem] text-ink sm:text-[2.8rem]">
            როგორ მუშაობს გაცვლა-გამოცვლა
          </h2>
          <ol className="mt-8 grid gap-4 sm:mt-10">
            {steps.map((s) => (
              <li key={s.key} className="rounded-[28px] p-6 sm:p-8" style={{ backgroundColor: s.bg }}>
                <p className="text-[13px] font-semibold uppercase tracking-wide text-ink/60">{s.kicker}</p>
                <h3 className="type-heading mt-2 text-[1.5rem] text-ink">{s.title}</h3>
                <p className="mt-2 max-w-[48ch] text-[15px] leading-relaxed text-ink/75">{s.body}</p>
                <div className="mt-6 flex justify-center">{s.visual(pinned, tick)}</div>
              </li>
            ))}
          </ol>
        </Container>
      )}
    </section>
  );
}
