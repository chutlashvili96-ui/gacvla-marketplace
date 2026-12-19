import type { Metadata } from "next";
import { Suspense } from "react";
import { ListingCard } from "@/components/listings/ListingCard";
import { ListingGrid } from "@/components/listings/ListingGrid";
import { NearMe } from "@/components/map/NearMe";
import { BackButton } from "@/components/ui/BackButton";
import { Container } from "@/components/ui/Container";
import { categories } from "@/lib/data/categories";
import { formatDistance, nearbyRadii, validCoords } from "@/lib/geo";
import { getNearbyListings } from "@/lib/data/listings";
import { listingNow } from "@/lib/data/sample-listings";
import { getSiteDictionary } from "@/lib/i18n/site";
import { getPlatformSettings } from "@/lib/platform-settings";
import { routes } from "@/lib/routes";

export const metadata: Metadata = { title: "განცხადებები შენთან ახლოს", robots: { index: false } };

export default function NearPage({ searchParams }: PageProps<"/near">) {
  return (
    <Container className="py-8 sm:py-10">
      <BackButton fallbackHref={routes.home} />
      <h1 className="type-display mt-5 text-3xl text-ink sm:text-4xl">შენთან ახლოს</h1>
      <Suspense fallback={<div className="min-h-[40vh]" aria-busy="true" />}>
        <Results searchParams={searchParams} />
      </Suspense>
    </Container>
  );
}

async function Results({ searchParams }: { searchParams: PageProps<"/near">["searchParams"] }) {
  const q = await searchParams;
  const lat = Number(typeof q.lat === "string" ? q.lat : NaN);
  const lng = Number(typeof q.lng === "string" ? q.lng : NaN);
  const rawRadius = Number(typeof q.r === "string" ? q.r : 5);
  const radius = nearbyRadii.includes(rawRadius) ? rawRadius : 5;
  const rawCategory = typeof q.category === "string" ? q.category : undefined;
  const category = categories.find((c) => c.slug === rawCategory)?.slug;
  if (!validCoords(lat, lng)) {
    return (
      <div className="mt-6 max-w-xl">
        <p className="mb-4 text-sm text-slate">აირჩიე რადიუსი და დაგვითანხმე მდებარეობის გამოყენებაზე — ნახავ განცხადებებს, რომლებიც რუკაზე ახლოს არის მონიშნული.</p>
        <NearMe category={category} />
      </div>
    );
  }
  const [settings, results] = await Promise.all([getPlatformSettings(), getNearbyListings(lat, lng, radius, 60, category)]);
  const t = getSiteDictionary(settings);
  const now = listingNow();
  return (
    <>
      <p className="mt-2 text-slate">{category ? `${t.categories[category]} · ` : ""}{radius} კმ-ის რადიუსში: {results.length} განცხადება</p>
      <div className="mt-5 max-w-xl"><NearMe initialRadius={radius} compact category={category} /></div>
      {results.length ? (
        <ListingGrid className="mt-6">
          {results.map(({ listing, distanceKm }) => (
            <div key={listing.id}>
              <p className="mb-1 text-[13px] font-semibold text-saperavi">{listing.coordsEstimated ? "≈ " : ""}{formatDistance(distanceKm)} დაშორებით</p>
              <ListingCard listing={listing} t={t} now={now} />
            </div>
          ))}
        </ListingGrid>
      ) : (
        <p className="mt-6 rounded-[var(--radius-card)] border border-dashed border-line-strong px-6 py-10 text-center text-sm leading-relaxed text-slate">ამ რადიუსში ჯერ განცხადება არ არის. სცადე უფრო დიდი რადიუსი. განცხადებები გამოჩნდება მხოლოდ მაშინ, თუ მფლობელმა რუკაზე ადგილი მონიშნა.</p>
      )}
    </>
  );
}
