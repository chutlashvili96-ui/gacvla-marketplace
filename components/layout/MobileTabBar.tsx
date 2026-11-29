import Link from "next/link";
import { Heart, House, Plus, Search, UserRound } from "lucide-react";
import { routes } from "@/lib/routes";
import type { Dictionary } from "@/lib/i18n";

/** App-style bottom navigation on phones and small tablets. */
export function MobileTabBar({ t }: { t: Dictionary }) {
  const item =
    "flex flex-1 flex-col items-center justify-center gap-1 text-[11px] font-medium text-slate transition-colors hover:text-ink";

  return (
    <nav
      aria-label={t.header.mainNav}
      className="fixed inset-x-0 bottom-0 z-30 border-t border-line bg-paper/95 pb-[env(safe-area-inset-bottom)] backdrop-blur lg:hidden"
    >
      <div className="mx-auto flex h-16 max-w-lg items-stretch px-2">
        <Link href={routes.home} className={item}>
          <House className="size-[22px]" strokeWidth={1.9} aria-hidden="true" />
          {t.mobileNav.home}
        </Link>
        <Link href={routes.search} className={item}>
          <Search className="size-[22px]" strokeWidth={1.9} aria-hidden="true" />
          {t.mobileNav.search}
        </Link>
        <Link href={routes.newListing} className={`${item} text-saperavi`} aria-label={t.header.postAd}>
          <span className="-mt-5 grid size-12 place-items-center rounded-full bg-saperavi text-white shadow-[0_8px_20px_-6px_rgb(142_31_63/0.55)] ring-4 ring-paper">
            <Plus className="size-6" strokeWidth={2.4} aria-hidden="true" />
          </span>
          {t.mobileNav.post}
        </Link>
        <Link href={routes.favorites} className={item}>
          <Heart className="size-[22px]" strokeWidth={1.9} aria-hidden="true" />
          {t.mobileNav.favorites}
        </Link>
        <Link href={routes.account} className={item}>
          <UserRound className="size-[22px]" strokeWidth={1.9} aria-hidden="true" />
          {t.mobileNav.account}
        </Link>
      </div>
    </nav>
  );
}
