import { NearMe } from "@/components/map/NearMe";
import { Container } from "@/components/ui/Container";
import { Hero } from "@/components/home/Hero";
import { CategoryGrid } from "@/components/home/CategoryGrid";
import { SectionHeader } from "@/components/home/SectionHeader";
import { NearbyListings } from "@/components/home/NearbyListings";
import { PostAdBanner } from "@/components/home/PostAdBanner";
import { HowItWorks } from "@/components/home/HowItWorks";
import { ListingCard } from "@/components/listings/ListingCard";
import { ListingGrid } from "@/components/listings/ListingGrid";
import { ListingRail } from "@/components/listings/ListingRail";
import {
  getExchangeListings,
  getFreeListings,
  getListingsInCity,
  getPinnedListings,
  getPopularListings,
  getRecentListings,
} from "@/lib/data/listings";
import { districtsOf } from "@/lib/data/locations";
import { SAMPLE_NOW } from "@/lib/data/sample-listings";
import { getSiteDictionary } from "@/lib/i18n/site";
import { getPlatformSettings, visibleCategories } from "@/lib/platform-settings";
import { routes } from "@/lib/routes";
import type { Listing } from "@/lib/types";

/** Launch city. Phase 2: derive from the visitor's saved preference. */
const HOME_CITY = "tbilisi";

export default function HomePage() {
  return (
    <Suspense fallback={<main aria-busy="true" className="min-h-[70vh] bg-mist" />}>
      <HomeContent />
    </Suspense>
  );
}

async function HomeContent() {
  const settings = await getPlatformSettings();
  const t = getSiteDictionary(settings);
  const now = SAMPLE_NOW;

  const [featured, recent, popular, exchange, free, nearby] = await Promise.all([
    getPinnedListings(10),
    getRecentListings(10),
    getPopularListings(10),
    getExchangeListings(10),
    getFreeListings(8),
    getListingsInCity(HOME_CITY, 30),
  ]);
  // Nothing appears twice on the page: pinned listings first (hero shows two, the featured row the rest),
  // then each list skips what an earlier one already showed.
  const heroPinned = featured.slice(0, 2);
  const morePinned = featured.slice(2);
  const seen = new Set(featured.map((l) => l.id));
  const fresh = (list: Listing[], limit = list.length) => {
    const out = list.filter((l) => !seen.has(l.id)).slice(0, limit);
    out.forEach((l) => seen.add(l.id));
    return out;
  };
  const recentShown = fresh(recent);
  const exchangeShown = fresh(exchange);
  const popularShown = fresh(popular);
  const nearbyPool = fresh(nearby, 15);
  const freeShown = fresh(free);
  const usedDistricts = new Set(nearbyPool.map((l) => l.location.districtSlug));
  const districts = districtsOf(HOME_CITY).filter((d) => usedDistricts.has(d.slug));

  return (
    <>
      <Hero t={t} featured={heroPinned} />

      {morePinned.length > 0 && (
        <section aria-labelledby="featured-title" className="py-10 sm:py-12">
          <Container>
            <SectionHeader id="featured-title" title={t.sections.featured} lead={t.sections.featuredLead} />
            <ListingRail labelledBy="featured-title" prevLabel={t.sections.scrollPrev} nextLabel={t.sections.scrollNext}>
              {morePinned.map((l) => (
                <ListingCard
                  key={l.id}
                  listing={l}
                  t={t}
                  now={now}
                  className="w-[46%] shrink-0 snap-start sm:w-[31%] lg:w-[calc((100%-3*1.25rem)/4)] xl:w-[calc((100%-4*1.25rem)/5)]"
                />
              ))}
            </ListingRail>
          </Container>
        </section>
      )}

      <HowItWorks exchangeTargets={exchange} />

      <CategoryGrid t={t} categories={visibleCategories(settings)} />

      {recentShown.length > 0 && (
        <section aria-labelledby="recent-title" className="py-10 sm:py-12">
          <Container>
            <SectionHeader
              id="recent-title"
              title={t.sections.recent}
              lead={t.sections.recentLead}
              href={`${routes.search}?sort=newest`}
              linkLabel={t.sections.showAll}
            />
            <ListingGrid>
              {recentShown.map((l) => (
                <ListingCard key={l.id} listing={l} t={t} now={now} />
              ))}
            </ListingGrid>
          </Container>
        </section>
      )}

      {exchangeShown.length > 0 && (
        <section aria-labelledby="exchange-title" className="py-10 sm:py-14">
          <Container>
            <SectionHeader
              id="exchange-title"
              title={t.sections.exchange}
              lead={t.sections.exchangeLead}
              href={`${routes.search}?type=exchange`}
              linkLabel={t.sections.showAll}
            />
            <ListingRail labelledBy="exchange-title" prevLabel={t.sections.scrollPrev} nextLabel={t.sections.scrollNext}>
              {exchangeShown.map((l) => (
                <ListingCard
                  key={l.id}
                  listing={l}
                  t={t}
                  now={now}
                  className="w-[46%] shrink-0 snap-start sm:w-[31%] lg:w-[calc((100%-3*1.25rem)/4)] xl:w-[calc((100%-4*1.25rem)/5)]"
                />
              ))}
            </ListingRail>
          </Container>
        </section>
      )}

      {popularShown.length > 0 && (
        <section aria-labelledby="popular-title" className="border-y border-line bg-mist py-10 sm:py-14">
          <Container>
            <SectionHeader
              id="popular-title"
              title={t.sections.popular}
              lead={t.sections.popularLead}
              href={`${routes.search}?sort=popular`}
              linkLabel={t.sections.showAll}
            />
            <ListingRail labelledBy="popular-title" prevLabel={t.sections.scrollPrev} nextLabel={t.sections.scrollNext}>
              {popularShown.map((l) => (
                <ListingCard
                  key={l.id}
                  listing={l}
                  t={t}
                  now={now}
                  className="w-[46%] shrink-0 snap-start sm:w-[31%] lg:w-[calc((100%-3*1.25rem)/4)] xl:w-[calc((100%-4*1.25rem)/5)]"
                />
              ))}
            </ListingRail>
          </Container>
        </section>
      )}

      <section aria-labelledby="nearby-title" className="py-10 sm:py-14">
        <Container>
          <SectionHeader id="nearby-title" title={t.sections.nearby} lead={t.sections.nearbyLead} />
          <div className="mb-8 max-w-xl"><NearMe /></div>
          {nearbyPool.length > 0 && (
            <NearbyListings
              filterLabel={t.sections.nearby}
              allLabel={t.sections.allDistricts}
              emptyLabel={t.sections.nearbyEmpty}
              districts={districts.map((d) => ({ slug: d.slug, name: d.name }))}
              items={nearbyPool.map((l) => ({
                id: l.id,
                districtSlug: l.location.districtSlug,
                node: <ListingCard listing={l} t={t} now={now} />,
              }))}
            />
          )}
        </Container>
      </section>

      {freeShown.length > 0 && (
        <section aria-labelledby="free-title" className="bg-free-tint/60 py-10 sm:py-14">
          <Container>
            <SectionHeader
              id="free-title"
              title={t.sections.free}
              lead={t.sections.freeLead}
              href={routes.category("free")}
              linkLabel={t.sections.showAll}
            />
            <ListingRail labelledBy="free-title" prevLabel={t.sections.scrollPrev} nextLabel={t.sections.scrollNext}>
              {freeShown.map((l) => (
                <ListingCard
                  key={l.id}
                  listing={l}
                  t={t}
                  now={now}
                  className="w-[46%] shrink-0 snap-start sm:w-[31%] lg:w-[calc((100%-3*1.25rem)/4)] xl:w-[calc((100%-4*1.25rem)/5)]"
                />
              ))}
            </ListingRail>
          </Container>
        </section>
      )}

      <PostAdBanner t={t} />
    </>
  );
}
import { Suspense } from "react";
