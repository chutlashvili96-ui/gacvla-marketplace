import { Container } from "@/components/ui/Container";
import { SearchForm } from "@/components/search/SearchForm";
import { HeroSearchSentinel } from "@/components/search/HeroSearchSentinel";
import type { Dictionary } from "@/lib/i18n";
import type { Listing } from "@/lib/types";
import { FeaturedShowcase } from "./FeaturedShowcase";

interface HeroProps {
  t: Dictionary;
  /** Real pinned listings. The dark block beside the headline exists only while there are some. */
  featured?: Listing[];
}

export function Hero({ t, featured = [] }: HeroProps) {
  const showcase = featured.slice(0, 2);
  return (
    <section aria-labelledby="hero-title" className="relative isolate overflow-hidden border-b border-line">
      <div className="hero-wash -z-10" aria-hidden="true" />
      <Container
        className={`grid items-center gap-10 py-10 sm:py-14 lg:py-16 xl:py-20 ${
          showcase.length ? "lg:grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)] lg:gap-14" : ""
        }`}
      >
        <div className="min-w-0">
          <h1
            id="hero-title"
            className="type-display max-w-[13ch] text-[2.6rem] text-ink sm:text-[3.2rem] lg:text-[3.6rem] xl:text-[4rem]"
          >
            {t.hero.title}
          </h1>
          <p className="mt-6 max-w-[46ch] text-[16px] leading-relaxed text-slate sm:text-[17px]">
            {t.hero.lead}
          </p>

          <HeroSearchSentinel>
            <SearchForm t={t} variant="hero" id="hero-search" className="mt-7 max-w-[640px] sm:mt-8" />
          </HeroSearchSentinel>
        </div>

        {showcase.length > 0 && (
          <div className="hidden rounded-[32px] bg-graphite p-8 ring-1 ring-black/10 lg:block xl:p-10">
            <FeaturedShowcase t={t} listings={showcase} />
          </div>
        )}
      </Container>
    </section>
  );
}
