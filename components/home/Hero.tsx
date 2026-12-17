import Link from "next/link";
import { Plus } from "lucide-react";
import { Container } from "@/components/ui/Container";
import { ButtonLink } from "@/components/ui/Button";
import { SearchForm } from "@/components/search/SearchForm";
import { HeroSearchSentinel } from "@/components/search/HeroSearchSentinel";
import { categoryIcons } from "@/components/listings/category-icons";
import { routes } from "@/lib/routes";
import type { Dictionary } from "@/lib/i18n";
import type { CategorySlug, Listing } from "@/lib/types";
import { FeaturedShowcase, SwapIllustration } from "./SwapIllustration";

interface HeroProps {
  t: Dictionary;
  swap: [Listing, Listing];
  /** Real pinned listings; when there are any they replace the illustrative swap cards. */
  featured?: Listing[];
  shortcuts: CategorySlug[];
}

export function Hero({ t, swap, featured = [], shortcuts }: HeroProps) {
  return (
    <section aria-labelledby="hero-title" className="relative isolate overflow-hidden border-b border-line">
      <div className="hero-wash -z-10" aria-hidden="true" />
      <Container className="grid items-center gap-10 py-10 sm:py-14 lg:grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)] lg:gap-14 lg:py-16 xl:py-20">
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
            <SearchForm t={t} variant="hero" id="hero-search" className="mt-7 sm:mt-8" />
          </HeroSearchSentinel>

          <ul className="mt-5 flex flex-wrap gap-2" aria-label={t.sections.categories}>
            {shortcuts.map((slug) => {
              const Icon = categoryIcons[slug];
              return (
                <li key={slug}>
                  <Link
                    href={routes.category(slug)}
                    className="flex h-9 items-center gap-2 rounded-full bg-mist pl-1.5 pr-3.5 text-[13.5px] font-medium text-ink-soft transition-colors hover:text-ink hover:ring-line-strong"
                  >
                    <span className="grid size-6 place-items-center rounded-full bg-paper text-saperavi">
                      <Icon className="size-3.5" strokeWidth={2} aria-hidden="true" />
                    </span>
                    {t.categories[slug]}
                  </Link>
                </li>
              );
            })}
          </ul>

          <div className="mt-8 flex flex-wrap items-center gap-x-4 gap-y-3 border-t border-line-strong/60 pt-6">
            <p className="text-[14.5px] font-medium text-ink-soft">{t.cta.title}</p>
            <ButtonLink href={routes.newListing} size="md" className="pl-3.5">
              <Plus className="size-[18px]" strokeWidth={2.4} aria-hidden="true" />
              {t.cta.button}
            </ButtonLink>
          </div>
        </div>

        <div className="hidden rounded-[32px] bg-graphite p-8 ring-1 ring-black/10 lg:block xl:p-10">
          {featured.length ? <FeaturedShowcase t={t} listings={featured.slice(0, 2)} /> : <SwapIllustration t={t} give={swap[0]} get={swap[1]} />}
        </div>
      </Container>
    </section>
  );
}
