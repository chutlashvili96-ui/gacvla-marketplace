import Link from "next/link";
import { Suspense } from "react";
import { Heart, Plus, Search } from "lucide-react";
import { AccountArea, GuestLinks } from "./AccountArea";
import { Logo } from "./Logo";
import { NavPill } from "@/components/layout/NavPill";
import { CategoryMenu } from "./CategoryMenu";
import { getPlatformSettings, visibleCategories } from "@/lib/platform-settings";
import { routes } from "@/lib/routes";
import type { Dictionary } from "@/lib/i18n";

export async function SiteHeader({ t }: { t: Dictionary }) {
  const categories = visibleCategories(await getPlatformSettings());
  const pill =
    "relative z-10 flex h-9 items-center whitespace-nowrap rounded-full px-3.5 text-[13.5px] font-medium text-ink-soft transition-colors hover:text-ink";
  return (
    <header className="sticky top-0 z-30 px-3 pt-3 sm:px-4">
      {/* Floating bar: logo | pill with main links | account + post */}
      <div className="relative isolate mx-auto flex h-16 max-w-[1320px] items-center gap-3 px-3 pl-5 sm:gap-4">
        {/* Frosted bar background lives in its own layer: a backdrop-filter on the bar itself would trap the glass dropdowns inside it. */}
        <span aria-hidden="true" className="absolute inset-0 -z-10 rounded-full bg-paper/90 shadow-search ring-1 ring-line backdrop-blur supports-[backdrop-filter]:bg-paper/75" />
        <Logo t={t} />

        <NavPill label={t.header.mainNav}>
          <CategoryMenu
            labels={t.categories}
            triggerLabel={t.header.allCategories}
            closeLabel={t.header.closeMenu}
            slugs={categories.map((c) => c.slug)}
          />
          <Link href={routes.search} data-nav-item className={pill}>
            განცხადებები
          </Link>
          <Link href={`${routes.search}?type=exchange`} data-nav-item className={pill}>
            გაცვლა
          </Link>
          <Link href={routes.category("free")} data-nav-item className={pill}>
            უფასოდ
          </Link>
        </NavPill>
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
