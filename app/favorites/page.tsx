import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { Heart } from "lucide-react";
import { RequireUser } from "@/components/auth/RequireUser";
import { ListingCard } from "@/components/listings/ListingCard";
import { ListingGrid } from "@/components/listings/ListingGrid";
import { BackButton } from "@/components/ui/BackButton";
import { buttonClasses } from "@/components/ui/Button";
import { Container } from "@/components/ui/Container";
import { getFavoriteListings } from "@/lib/data/listings";
import { listingNow } from "@/lib/data/sample-listings";
import { getSiteDictionary } from "@/lib/i18n/site";
import { getPlatformSettings } from "@/lib/platform-settings";
import { routes } from "@/lib/routes";

export const metadata: Metadata = { title: "რჩეულები", robots: { index: false } };

export default function FavoritesPage() {
  return (
    <Suspense fallback={<div className="min-h-[60vh]" />}>
      <RequireUser returnTo={routes.favorites}>
        <FavoritesContent />
      </RequireUser>
    </Suspense>
  );
}

async function FavoritesContent() {
  const [settings, listings] = await Promise.all([getPlatformSettings(), getFavoriteListings()]);
  const t = getSiteDictionary(settings);
  return (
    <Container className="py-8 sm:py-10">
      <BackButton fallbackHref={routes.home} />
      <h1 className="type-display mt-5 text-3xl text-ink sm:text-4xl">რჩეულები</h1>
      {listings.length === 0 ? (
        <div className="mt-8 grid place-items-center rounded-2xl p-10 text-center ring-1 ring-line">
          <Heart className="size-10 text-muted" aria-hidden="true" />
          <h2 className="mt-4 text-lg font-semibold text-ink">რჩეულებში ჯერ არაფერია</h2>
          <p className="mt-2 max-w-md text-sm text-slate">დააჭირე გულს ნებისმიერ განცხადებაზე და აქ შეინახება.</p>
          <Link href={routes.search} className={`${buttonClasses({ variant: "primary" })} mt-5`}>განცხადებების ნახვა</Link>
        </div>
      ) : (
        <ListingGrid className="mt-6">
          {listings.map((listing) => <ListingCard key={listing.id} listing={listing} t={t} now={listingNow()} />)}
        </ListingGrid>
      )}
    </Container>
  );
}
