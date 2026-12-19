import { NearMe } from "@/components/map/NearMe";
import { Container } from "@/components/ui/Container";
import { Hero } from "@/components/home/Hero";
import { CategoryGrid } from "@/components/home/CategoryGrid";
import { SectionHeader } from "@/components/home/SectionHeader";
import { NearbyListings } from "@/components/home/NearbyListings";
import { PostAdBanner } from "@/components/home/PostAdBanner";
import { HowItWorks } from "@/components/home/HowItWorks";
import { ScrollStory } from "@/components/home/ScrollStory";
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
import { SAMPLE_NOW, sampleListings } from "@/lib/data/sample-listings";
import { getSiteDictionary } from "@/lib/i18n/site";
import { getPlatformSettings, isCategoryEnabled, visibleCategories } from "@/lib/platform-settings";
import { routes } from "@/lib/routes";
import type { CategorySlug, Listing } from "@/lib/types";

/** Launch city. Phase 2: derive from the visitor's saved preference. */
const HOME_CITY = "tbilisi";
const heroShortcuts: CategorySlug[] = ["phones", "electronics", "furniture", "clothing", "gaming", "baby-kids", "free"];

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
  // Purely illustrative cards for the hero swap visual (never linked to real data).
  const sampleGive = sampleListings.find((l) => l.id === "l-1003") ?? sampleListings[0];
  const swapGive: Listing = { ...sampleGive, type: "exchange", price: null, createdAt: SAMPLE_NOW.toISOString() };

  // The "wanted in return" side of the hero swap visual.
  const swapGet: Listing = {
    id: "hero-swap-get",
    title: "iPad Pro 11\", 2021",
    type: "exchange",
    category: "phones",
    price: null,
    location: { citySlug: "tbilisi", districtSlug: "vake" },
    createdAt: now.toISOString(),
    views: 0,
    images: [],
    imageCount: 0,
  };

  // Don't repeat what "recent" already shows.
  const recentIds = new Set(recent.map((l) => l.id));
  const nearbyPool = nearby.filter((l) => !recentIds.has(l.id)).slice(0, 15);
  const usedDistricts = new Set(nearbyPool.map((l) => l.location.districtSlug));
  const districts = districtsOf(HOME_CITY).filter((d) => usedDistricts.has(d.slug));

  return (
    <>
      <Hero t={t} swap={[swapGive, swapGet]} featured={featured} shortcuts={heroShortcuts.filter((slug) => isCategoryEnabled(settings, slug))} />

      {featured.length > 0 && (
        <section aria-labelledby="featured-title" className="py-10 sm:py-12">
          <Container className="reveal">
            <SectionHeader id="featured-title" title={t.sections.featured} lead={t.sections.featuredLead} />
            <ListingRail labelledBy="featured-title" prevLabel={t.sections.scrollPrev} nextLabel={t.sections.scrollNext}>
              {featured.map((l) => (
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

      <ScrollStory />

      <HowItWorks />

      <CategoryGrid t={t} categories={visibleCategories(settings)} />

      <section aria-labelledby="recent-title" className="py-10 sm:py-12">
        <Container className="reveal">
          <SectionHeader
            id="recent-title"
            title={t.sections.recent}
            lead={t.sections.recentLead}
            href={`${routes.search}?sort=newest`}
            linkLabel={t.sections.showAll}
          />
          <ListingGrid>
            {recent.map((l) => (
              <ListingCard key={l.id} listing={l} t={t} now={now} />
            ))}
          </ListingGrid>
        </Container>
      </section>

      {exchange.length > 0 && (
        <section aria-labelledby="exchange-title" className="py-10 sm:py-14">
          <Container className="reveal">
            <SectionHeader
              id="exchange-title"
              title={t.sections.exchange}
              lead={t.sections.exchangeLead}
              href={`${routes.search}?type=exchange`}
              linkLabel={t.sections.showAll}
            />
            <ListingRail labelledBy="exchange-title" prevLabel={t.sections.scrollPrev} nextLabel={t.sections.scrollNext}>
              {exchange.map((l) => (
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

      <section aria-labelledby="popular-title" className="px-3 py-6 sm:px-4">
        <div className="reveal mx-auto max-w-[1400px] rounded-[40px] bg-[#f3d54e] py-10 sm:py-14">
        <Container>
          <SectionHeader
            id="popular-title"
            title={t.sections.popular}
            lead={t.sections.popularLead}
            href={`${routes.search}?sort=popular`}
            linkLabel={t.sections.showAll}
          />
          <ListingRail labelledBy="popular-title" prevLabel={t.sections.scrollPrev} nextLabel={t.sections.scrollNext}>
            {popular.map((l) => (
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
        </div>
      </section>

      <section aria-labelledby="nearby-title" className="py-10 sm:py-14">
        <Container className="reveal">
          <SectionHeader id="nearby-title" title={t.sections.nearby} lead={t.sections.nearbyLead} />
          <div className="mb-8 max-w-xl"><NearMe /></div>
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
        </Container>
      </section>

      <section aria-labelledby="free-title" className="px-3 py-6 sm:px-4">
        <div className="reveal mx-auto max-w-[1400px] rounded-[40px] bg-[#9ae9e4] py-10 sm:py-14">
        <Container>
          <SectionHeader
            id="free-title"
            title={t.sections.free}
            lead={t.sections.freeLead}
            href={routes.category("free")}
            linkLabel={t.sections.showAll}
          />
          <ListingRail labelledBy="free-title" prevLabel={t.sections.scrollPrev} nextLabel={t.sections.scrollNext}>
            {free.map((l) => (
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
        </div>
      </section>

      <PostAdBanner t={t} />
    </>
  );
}
import { Suspense } from "react";
