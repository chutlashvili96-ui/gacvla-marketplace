import { Container } from "@/components/ui/Container";
import { SearchForm } from "@/components/search/SearchForm";
import { HeroSearchSentinel } from "@/components/search/HeroSearchSentinel";
import { LiquidBackdrop } from "./LiquidBackdrop";
import { CategoryScroller, type CategoryTile } from "./CategoryScroller";
import { categories as categoryMeta } from "@/lib/data/categories";
import { routes } from "@/lib/routes";
import type { Dictionary } from "@/lib/i18n";
import type { CategorySlug, Listing } from "@/lib/types";

interface HeroProps {
  t: Dictionary;
  swap: [Listing, Listing];
  /** Every visible category, shown as the scrolling tile row. */
  categories: CategorySlug[];
}

export function Hero({ t, categories }: HeroProps) {
  const tiles: CategoryTile[] = categories
    .map((slug) => categoryMeta.find((c) => c.slug === slug))
    .filter((c): c is (typeof categoryMeta)[number] => Boolean(c))
    .map((c) => ({ slug: c.slug, label: t.categories[c.slug], href: routes.category(c.slug), tone: c.tone, ink: c.ink }));

  return (
    <section aria-labelledby="hero-title" className="relative isolate overflow-hidden pb-6">
      <LiquidBackdrop />
      <Container className="flex flex-col items-center pt-12 text-center sm:pt-16 lg:pt-20">
        <p className="rounded-full bg-paper px-4 py-1.5 text-[13px] font-semibold text-saperavi shadow-soft ring-1 ring-line">
          {t.brand.tagline.join(" • ")}
        </p>
        <h1
          id="hero-title"
          className="type-display mt-6 max-w-[14ch] text-[3rem] text-ink sm:text-[4.6rem] lg:text-[6rem]"
        >
          {/* One sentence per line, so a late web-font swap cannot change the number of lines (layout shift). */}
          {t.hero.title.split(/(?<=\.)\s+/).map((sentence) => (
            <span key={sentence} className="block">{sentence}</span>
          ))}
        </h1>
        <p className="mt-6 max-w-[52ch] text-[16px] leading-relaxed text-slate sm:text-[18px]">{t.hero.lead}</p>


        <HeroSearchSentinel>
          <SearchForm t={t} variant="hero" id="hero-search" className="mt-10 w-full max-w-3xl text-left" />
        </HeroSearchSentinel>

      </Container>

      {/* Every category: scroll sideways, tiles tilt and straighten as they pass */}
      <div className="mt-8 sm:mt-10">
        <CategoryScroller
          items={tiles}
          label={t.sections.categories}
          prevLabel={t.sections.scrollPrev}
          nextLabel={t.sections.scrollNext}
        />
      </div>
    </section>
  );
}
