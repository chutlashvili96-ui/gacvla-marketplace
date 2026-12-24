import { Container } from "@/components/ui/Container";
import { Hero } from "@/components/home/Hero";
import { SectionHeader } from "@/components/home/SectionHeader";
import { PostAdBanner } from "@/components/home/PostAdBanner";
import { ScrollStory } from "@/components/home/ScrollStory";
import { ListingCard } from "@/components/listings/ListingCard";
import { ListingRail } from "@/components/listings/ListingRail";
import { getFreeListings, getPinnedListings, getPopularListings } from "@/lib/data/listings";
import { SAMPLE_NOW, sampleListings } from "@/lib/data/sample-listings";
import { getSiteDictionary } from "@/lib/i18n/site";
import { getPlatformSettings, visibleCategories } from "@/lib/platform-settings";
import { routes } from "@/lib/routes";
import type { Listing } from "@/lib/types";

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

  const [popular, free, pinned] = await Promise.all([getPopularListings(10), getFreeListings(8), getPinnedListings(10)]);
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


  return (
    <>
      <Hero t={t} swap={[swapGive, swapGet]} categories={visibleCategories(settings).map((c) => c.slug)} />

      {pinned.length > 0 && (
        <section aria-labelledby="featured-title" className="px-3 py-6 sm:px-4">
          <div className="mx-auto max-w-[1400px] rounded-[40px] bg-[#d9d2ff] py-10 sm:py-14">
            <Container>
              <SectionHeader id="featured-title" title={t.sections.featured} lead={t.sections.featuredLead} />
              <ListingRail autoAdvanceMs={4000} labelledBy="featured-title" prevLabel={t.sections.scrollPrev} nextLabel={t.sections.scrollNext}>
                {pinned.map((l) => (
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
      )}

      <ScrollStory />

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
