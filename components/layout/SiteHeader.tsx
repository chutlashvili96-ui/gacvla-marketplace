import Link from "next/link";
import { Heart, Plus, UserRound } from "lucide-react";
import { Logo } from "./Logo";
import { CategoryMenu } from "./CategoryMenu";
import { Container } from "@/components/ui/Container";
import { ButtonLink } from "@/components/ui/Button";
import { SearchForm } from "@/components/search/SearchForm";
import { categories } from "@/lib/data/categories";
import { routes } from "@/lib/routes";
import type { Dictionary } from "@/lib/i18n";

export function SiteHeader({ t }: { t: Dictionary }) {
  return (
    <header className="sticky top-0 z-30 border-b border-line bg-paper/95 backdrop-blur supports-[backdrop-filter]:bg-paper/85">
      <Container className="flex h-16 items-center gap-4 lg:h-[72px] lg:gap-6">
        <Logo t={t} />

        <div className="header-search hidden min-w-0 flex-1 xl:block">
          <div className="max-w-xl">
            <SearchForm t={t} id="header-search" />
          </div>
        </div>
        <div className="flex-1 xl:hidden" />

        <nav aria-label={t.header.mainNav} className="flex items-center gap-1 sm:gap-2">
          <Link
            href={routes.favorites}
            className="hidden size-10 place-items-center rounded-full text-ink-soft transition-colors hover:bg-mist hover:text-ink lg:grid"
            aria-label={t.header.favorites}
          >
            <Heart className="size-5" strokeWidth={1.9} />
          </Link>

          <div className="hidden items-center text-[14px] font-semibold sm:flex">
            <Link
              href={routes.login}
              className="rounded-lg px-3 py-2 text-ink-soft transition-colors hover:bg-mist hover:text-ink"
            >
              {t.header.login}
            </Link>
            <span className="h-4 w-px bg-line-strong" aria-hidden="true" />
            <Link
              href={routes.register}
              className="rounded-lg px-3 py-2 text-ink-soft transition-colors hover:bg-mist hover:text-ink"
            >
              {t.header.register}
            </Link>
          </div>

          <Link
            href={routes.login}
            aria-label={t.header.login}
            className="grid size-10 place-items-center rounded-full text-ink-soft hover:bg-mist sm:hidden"
          >
            <UserRound className="size-5" strokeWidth={1.9} />
          </Link>

          <span className="hidden sm:block">
            <ButtonLink href={routes.newListing} className="pl-3.5">
              <Plus className="size-[18px]" strokeWidth={2.4} aria-hidden="true" />
              {t.header.postAd}
            </ButtonLink>
          </span>
        </nav>
      </Container>

      {/* Category bar */}
      <div className="relative border-t border-line/70">
        <Container className="flex h-12 items-center gap-3">
          <CategoryMenu
            labels={t.categories}
            triggerLabel={t.header.allCategories}
            closeLabel={t.header.closeMenu}
          />
          <span className="h-5 w-px shrink-0 bg-line" aria-hidden="true" />
          <ul className="scrollbar-none -mr-4 flex min-w-0 flex-1 items-center gap-0.5 overflow-x-auto pr-4 sm:-mr-6 sm:pr-6 lg:mr-0 lg:pr-0 [mask-image:linear-gradient(to_right,#000_92%,transparent)]">
            {categories
              .filter((c) => c.slug !== "other")
              .map((c) => (
                <li key={c.slug} className="shrink-0">
                  <Link
                    href={routes.category(c.slug)}
                    className={
                      c.slug === "free"
                        ? "block rounded-full px-3 py-1.5 text-[13.5px] font-semibold text-free transition-colors hover:bg-free-tint"
                        : "block rounded-full px-3 py-1.5 text-[13.5px] font-medium text-ink-soft transition-colors hover:bg-mist hover:text-ink"
                    }
                  >
                    {t.categories[c.slug]}
                  </Link>
                </li>
              ))}
          </ul>
        </Container>
      </div>
    </header>
  );
}
