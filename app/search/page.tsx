import type { Metadata } from "next";
import { Suspense } from "react";
import { BackButton } from "@/components/ui/BackButton";
import { Container } from "@/components/ui/Container";
import { SearchResults, parseSearchQuery } from "@/components/search/SearchResults";
import { FeaturedRow } from "@/components/home/FeaturedRow";
import { getPinnedListings } from "@/lib/data/listings";
import { listingNow } from "@/lib/data/sample-listings";
import { getSiteDictionary } from "@/lib/i18n/site";
import { getPlatformSettings } from "@/lib/platform-settings";
import { routes } from "@/lib/routes";

export const metadata: Metadata = { title: "ძებნა", robots: { index: false, follow: true } };

export default function SearchPage({ searchParams }: PageProps<"/search">) {
  return (
    <Container className="py-8 sm:py-10">
      <BackButton fallbackHref={routes.home} />
      <h1 className="type-display mt-5 text-3xl text-ink sm:text-4xl">ძებნა</h1>
      <div className="mt-6">
        <Suspense fallback={<div className="min-h-[40vh]" aria-busy="true" />}>
          <Results searchParams={searchParams} />
        </Suspense>
      </div>
    </Container>
  );
}

async function Results({ searchParams }: { searchParams: PageProps<"/search">["searchParams"] }) {
  const [settings, query] = await Promise.all([getPlatformSettings(), searchParams]);
  const t = getSiteDictionary(settings);
  const params = await parseSearchQuery(query);
  // On the exchange page the pinned listings also show as a rotating row above the results.
  const pinned = params.type === "exchange" && (params.page ?? 1) <= 1 ? (await getPinnedListings(10)).filter((l) => l.type === "exchange") : [];
  return (
    <>
      <FeaturedRow listings={pinned} t={t} now={listingNow()} framed={false} />
      <SearchResults t={t} params={params} basePath={routes.search} savedStatus={typeof query.saved === "string" ? query.saved : undefined} />
    </>
  );
}
