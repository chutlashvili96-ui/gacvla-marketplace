import Link from "next/link";
import { Plus } from "lucide-react";
import { Container } from "@/components/ui/Container";
import { ButtonLink } from "@/components/ui/Button";
import { SearchForm } from "@/components/search/SearchForm";
import { HeroSearchSentinel } from "@/components/search/HeroSearchSentinel";
import { categoryIcons } from "@/components/listings/category-icons";
import { categoryBySlug } from "@/lib/data/categories";
import { routes } from "@/lib/routes";
import type { Dictionary } from "@/lib/i18n";
import type { CategorySlug, Listing } from "@/lib/types";
import { SwapIllustration } from "./SwapIllustration";

interface HeroProps {
  t: Dictionary;
  swap: [Listing, Listing];
  shortcuts: CategorySlug[];
}

export function Hero({ t, swap, shortcuts }: HeroProps) {
  return (
    <section aria-labelledby="hero-title" className="bg-saperavi-deep text-white">
      <Container className="grid items-center gap-10 py-10 sm:py-14 lg:grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)] lg:gap-14 lg:py-16 xl:py-20">
        <div className="min-w-0">
          <h1
            id="hero-title"
            className="type-display max-w-[15ch] text-[2.6rem] text-white sm:text-[3.6rem] lg:text-[4rem] xl:text-[4.6rem]"
          >
            {t.hero.title}
          </h1>
          <p className="mt-6 max-w-[46ch] text-[16px] leading-relaxed text-white/80 sm:text-[17px]">
            {t.hero.lead}
          </p>

          <HeroSearchSentinel>
            <SearchForm t={t} variant="hero" id="hero-search" className="mt-7 sm:mt-8" />
          </HeroSearchSentinel>

          <ul className="mt-5 flex flex-wrap gap-2" aria-label={t.sections.categories}>
            {shortcuts.map((slug) => {
              const Icon = categoryIcons[slug];
              const cat = categoryBySlug[slug];
              return (
                <li key={slug}>
                  <Link
                    href={routes.category(slug)}
                    className="flex h-9 items-center gap-2 rounded-full bg-paper pl-1.5 pr-3.5 text-[13.5px] font-medium text-ink-soft ring-1 ring-line transition-colors hover:text-ink hover:ring-line-strong"
                  >
                    <span
                      className="grid size-6 place-items-center rounded-full"
                      style={{ background: cat.tone, color: cat.ink }}
                    >
                      <Icon className="size-3.5" strokeWidth={2} aria-hidden="true" />
                    </span>
                    {t.categories[slug]}
                  </Link>
                </li>
              );
            })}
          </ul>

          <div className="mt-8 flex flex-wrap items-center gap-x-4 gap-y-3 border-t border-white/20 pt-6">
            <p className="text-[14.5px] font-medium text-white/90">{t.cta.title}</p>
            <ButtonLink href={routes.newListing} variant="inverse" size="md" className="pl-3.5">
              <Plus className="size-[18px]" strokeWidth={2.4} aria-hidden="true" />
              {t.cta.button}
            </ButtonLink>
          </div>
        </div>

        <div className="hidden lg:block">
          <SwapIllustration t={t} give={swap[0]} get={swap[1]} />
        </div>
      </Container>
    </section>
  );
}
