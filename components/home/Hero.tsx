import Link from "next/link";
import { Plus } from "lucide-react";
import { Container } from "@/components/ui/Container";
import { ButtonLink } from "@/components/ui/Button";
import { SearchForm } from "@/components/search/SearchForm";
import { HeroSearchSentinel } from "@/components/search/HeroSearchSentinel";
import { categoryIcons } from "@/components/listings/category-icons";
import { categories as categoryMeta } from "@/lib/data/categories";
import { routes } from "@/lib/routes";
import type { Dictionary } from "@/lib/i18n";
import type { CategorySlug, Listing } from "@/lib/types";

interface HeroProps {
  t: Dictionary;
  swap: [Listing, Listing];
  /** Real pinned listings; kept for the featured row below the hero. */
  featured?: Listing[];
  shortcuts: CategorySlug[];
}

/** Rotation / offset / delay for the five floating tiles (centre one is tallest). */
const tiles = [
  { rot: "-rotate-6", y: "mt-10", h: "h-44 sm:h-60", delay: "0s" },
  { rot: "rotate-3", y: "mt-2", h: "h-52 sm:h-72", delay: "-1.2s" },
  { rot: "-rotate-2", y: "-mt-4", h: "h-60 sm:h-80", delay: "-2.4s" },
  { rot: "rotate-6", y: "mt-3", h: "h-52 sm:h-72", delay: "-3.6s" },
  { rot: "-rotate-3", y: "mt-12", h: "h-44 sm:h-60", delay: "-4.8s" },
];

export function Hero({ t, shortcuts }: HeroProps) {
  const showcase = shortcuts
    .slice(0, 5)
    .map((slug) => categoryMeta.find((c) => c.slug === slug))
    .filter((c): c is (typeof categoryMeta)[number] => Boolean(c));

  return (
    <section aria-labelledby="hero-title" className="relative isolate overflow-hidden pb-6">
      <div className="hero-wash -z-10 opacity-60" aria-hidden="true" />
      <Container className="flex flex-col items-center pt-12 text-center sm:pt-16 lg:pt-20">
        <p className="rounded-full bg-paper px-4 py-1.5 text-[13px] font-semibold text-saperavi shadow-soft ring-1 ring-line">
          {t.brand.tagline.join(" • ")}
        </p>
        <h1
          id="hero-title"
          className="type-display mt-6 max-w-[14ch] text-[3rem] text-ink sm:text-[4.6rem] lg:text-[6rem]"
        >
          {t.hero.title}
        </h1>
        <p className="mt-6 max-w-[52ch] text-[16px] leading-relaxed text-slate sm:text-[18px]">{t.hero.lead}</p>

        <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
          <ButtonLink href={routes.newListing} size="lg" className="pl-5">
            <Plus className="size-5" strokeWidth={2.4} aria-hidden="true" />
            {t.cta.button}
          </ButtonLink>
          <ButtonLink href={routes.search} variant="secondary" size="lg">
            {t.search.submit}
          </ButtonLink>
        </div>

        <HeroSearchSentinel>
          <SearchForm t={t} variant="hero" id="hero-search" className="mt-10 w-full max-w-3xl text-left" />
        </HeroSearchSentinel>

        <ul className="mt-5 flex flex-wrap justify-center gap-2" aria-label={t.sections.categories}>
          {shortcuts.map((slug) => {
            const Icon = categoryIcons[slug];
            return (
              <li key={slug}>
                <Link
                  href={routes.category(slug)}
                  className="flex h-9 items-center gap-2 rounded-full bg-paper pl-1.5 pr-3.5 text-[13.5px] font-medium text-ink-soft shadow-soft transition-all hover:-translate-y-0.5 hover:text-ink"
                >
                  <span className="grid size-6 place-items-center rounded-full bg-saperavi-tint text-saperavi">
                    <Icon className="size-3.5" strokeWidth={2} aria-hidden="true" />
                  </span>
                  {t.categories[slug]}
                </Link>
              </li>
            );
          })}
        </ul>
      </Container>

      {/* Floating category tiles, gently bobbing */}
      <Container className="mt-12 sm:mt-16">
        <ul className="flex items-start justify-center gap-3 sm:gap-6" aria-hidden="true">
          {showcase.map((c, i) => {
            const Icon = categoryIcons[c.slug];
            const tile = tiles[i];
            return (
              <li key={c.slug} className={`${tile.y} min-w-0 flex-1`}>
                <div
                  className={`hero-float ${tile.rot} ${tile.h} grid place-items-center rounded-[28px] shadow-lift sm:rounded-[36px]`}
                  style={{ background: c.tone, color: c.ink, animationDelay: tile.delay }}
                >
                  <Icon className="size-1/3 w-1/3" strokeWidth={1.3} />
                </div>
              </li>
            );
          })}
        </ul>
      </Container>
    </section>
  );
}
