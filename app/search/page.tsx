import type { Metadata } from "next";
import { Suspense } from "react";
import { BackButton } from "@/components/ui/BackButton";
import { Container } from "@/components/ui/Container";
import { SearchResults, parseSearchQuery } from "@/components/search/SearchResults";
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
  return <SearchResults t={t} params={await parseSearchQuery(query)} basePath={routes.search} savedStatus={typeof query.saved === "string" ? query.saved : undefined} />;
}
