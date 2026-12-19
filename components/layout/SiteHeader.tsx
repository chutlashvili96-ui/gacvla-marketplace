import Link from "next/link";
import { Suspense } from "react";
import { Heart, Plus, Search } from "lucide-react";
import { AccountArea, GuestLinks } from "./AccountArea";
import { Logo } from "./Logo";
import { CategoryMenu } from "./CategoryMenu";
import { getPlatformSettings, visibleCategories } from "@/lib/platform-settings";
import { routes } from "@/lib/routes";
import type { Dictionary } from "@/lib/i18n";

export async function SiteHeader({ t }: { t: Dictionary }) {
  const categories = visibleCategories(await getPlatformSettings());
  const pill =
    "flex h-9 items-center rounded-full px-3.5 text-[13.5px] font-medium text-ink-soft transition-colors hover:bg-paper hover:text-ink";
  return (
    <header className="sticky top-0 z-30 px-3 pt-3 sm:px-4">
      {/* Floating bar: logo | pill with main links | account + post */}
      <div className="mx-auto flex h-16 max-w-[1320px] items-center gap-3 rounded-full bg-paper/90 px-3 pl-5 shadow-search ring-1 ring-line backdrop-blur supports-[backdrop-filter]:bg-paper/75 sm:gap-4">
        <Logo t={t} />

        <nav
          aria-label={t.header.mainNav}
          className="mx-auto hidden items-center gap-0.5 rounded-full bg-mist p-1 lg:flex"
        >
          <CategoryMenu
            labels={t.categories}
            triggerLabel={t.header.allCategories}
            closeLabel={t.header.closeMenu}
            slugs={categories.map((c) => c.slug)}
          />
          <Link href={routes.search} className={pill}>
            {t.search.submit}
          </Link>
          <Link href={`${routes.search}?type=exchange`} className={pill}>
            გაცვლა
          </Link>
          <Link href={routes.category("free")} className={pill}>
            უფასოდ
          </Link>
        </nav>
        <div className="flex-1 lg:hidden" />

        <div className="flex items-center gap-1 sm:gap-2">
          <Link
            href={routes.search}
            aria-label={t.search.submit}
            className="grid size-10 place-items-center rounded-full text-ink-soft transition-colors hover:bg-mist hover:text-ink lg:hidden"
          >
            <Search className="size-5" strokeWidth={1.9} />
          </Link>
          <Link
            href={routes.favorites}
            className="hidden size-10 place-items-center rounded-full text-ink-soft transition-colors hover:bg-mist hover:text-ink lg:grid"
            aria-label={t.header.favorites}
          >
            <Heart className="size-5" strokeWidth={1.9} />
          </Link>

          <Suspense fallback={<GuestLinks t={t} />}>
            <AccountArea t={t} />
          </Suspense>

          <Link
            href={routes.newListing}
            className="inline-flex h-11 items-center gap-2 whitespace-nowrap rounded-full bg-graphite pl-3.5 pr-5 text-sm font-semibold text-white transition-colors hover:bg-saperavi-deep max-sm:hidden"
          >
            <Plus className="size-[18px]" strokeWidth={2.4} aria-hidden="true" />
            {t.header.postAd}
          </Link>
        </div>
      </div>
    </header>
  );
}
