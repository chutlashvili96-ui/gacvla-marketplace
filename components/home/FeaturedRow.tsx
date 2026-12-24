import { Container } from "@/components/ui/Container";
import { SectionHeader } from "@/components/home/SectionHeader";
import { ListingCard } from "@/components/listings/ListingCard";
import { ListingRail } from "@/components/listings/ListingRail";
import type { Dictionary } from "@/lib/i18n";
import type { Listing } from "@/lib/types";

/** Admin-pinned listings; moves to the next page every 4 seconds. Renders nothing when none are pinned. */
export function FeaturedRow({ listings, t, now, framed = true }: { listings: Listing[]; t: Dictionary; now: Date; framed?: boolean }) {
  if (listings.length === 0) return null;
  return (
    <section aria-labelledby="featured-title" className={framed ? "px-3 py-6 sm:px-4" : "mb-6"}>
      <div className={`mx-auto max-w-[1400px] rounded-[40px] bg-[#d9d2ff] ${framed ? "py-10 sm:py-14" : "py-8"}`}>
        <Container>
          <SectionHeader id="featured-title" title={t.sections.featured} lead={t.sections.featuredLead} />
          <ListingRail autoAdvanceMs={4000} labelledBy="featured-title" prevLabel={t.sections.scrollPrev} nextLabel={t.sections.scrollNext}>
            {listings.map((l) => (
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
  );
}
