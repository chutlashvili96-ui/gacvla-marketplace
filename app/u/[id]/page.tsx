import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { ListingCard } from "@/components/listings/ListingCard";
import { ListingGrid } from "@/components/listings/ListingGrid";
import { BackButton } from "@/components/ui/BackButton";
import { Container } from "@/components/ui/Container";
import { getUserListings } from "@/lib/data/listings";
import { listingNow } from "@/lib/data/sample-listings";
import { getPublicProfile, getPublicReviews } from "@/lib/data/profiles";
import { Avatar } from "@/components/ui/Avatar";
import { ReportButton } from "@/components/reports/ReportButton";
import { getCurrentUser } from "@/lib/auth/session";
import { getSiteDictionary } from "@/lib/i18n/site";
import { getPlatformSettings } from "@/lib/platform-settings";
import { routes } from "@/lib/routes";

export const metadata: Metadata = { title: "მომხმარებლის გვერდი", robots: { index: false } };

export default function PublicProfilePage({ params, searchParams }: PageProps<"/u/[id]">) {
  return (
    <Container className="py-8 sm:py-10">
      <BackButton fallbackHref={routes.home} />
      <Suspense fallback={<div className="min-h-[50vh]" aria-busy="true" />}>
        <Content params={params} searchParams={searchParams} />
      </Suspense>
    </Container>
  );
}

async function Content({ params, searchParams }: { params: PageProps<"/u/[id]">["params"]; searchParams: PageProps<"/u/[id]">["searchParams"] }) {
  const [{ id }, query, viewer] = await Promise.all([params, searchParams, getCurrentUser()]);
  const profile = await getPublicProfile(id);
  if (!profile) notFound();
  const [settings, listings, reviews] = await Promise.all([getPlatformSettings(), getUserListings(id), getPublicReviews(id)]);
  const t = getSiteDictionary(settings);
  const since = new Intl.DateTimeFormat("ka-GE", { month: "long", year: "numeric" }).format(new Date(profile.memberSince));
  return (
    <>
      <div className="mt-6 flex items-center gap-4">
        <Avatar name={profile.fullName} url={profile.avatarUrl} />
        <div className="min-w-0">
          <h1 className="type-heading truncate text-[1.6rem] text-ink">{profile.fullName}</h1>
          {profile.ratingCount > 0 && profile.ratingAvg != null && <p className="text-sm font-semibold text-ink"><span className="text-saperavi" aria-hidden="true">★</span> {profile.ratingAvg.toFixed(1)} <span className="font-normal text-slate">({profile.ratingCount} შეფასება)</span></p>}
          <p className="text-sm text-slate">{profile.city ? `${profile.city} · ` : ""}საიტზეა {since}-დან</p>
        </div>
      </div>
      {profile.bio && <p className="mt-4 max-w-2xl whitespace-pre-wrap text-[15px] leading-relaxed text-ink-soft">{profile.bio}</p>}
      {reviews.length > 0 && (
        <section className="mt-8" aria-labelledby="reviews-title">
          <h2 id="reviews-title" className="type-heading text-xl text-ink">შეფასებები</h2>
          <ul className="mt-3 grid max-w-2xl gap-3">
            {reviews.map((r, i) => (
              <li key={i} className="rounded-xl p-4 ring-1 ring-line">
                <p className="text-sm font-semibold text-ink"><span className="text-saperavi" aria-label={`${r.stars} ვარსკვლავი`}>{"★".repeat(r.stars)}{"☆".repeat(5 - r.stars)}</span> · {r.raterName}</p>
                {r.comment && <p className="mt-1 whitespace-pre-wrap break-words text-sm text-ink-soft">{r.comment}</p>}
              </li>
            ))}
          </ul>
        </section>
      )}
      {viewer && viewer.id !== id && <ReportButton userId={id} returnTo={`/u/${id}`} status={typeof query.report === "string" ? query.report : undefined} />}
      <h2 className="type-heading mt-8 text-xl text-ink">აქტიური განცხადებები ({listings.length})</h2>
      {listings.length ? (
        <ListingGrid className="mt-5">{listings.map((l) => <ListingCard key={l.id} listing={l} t={t} now={listingNow()} />)}</ListingGrid>
      ) : (
        <p className="mt-4 text-sm text-slate">ამ მომხმარებელს ახლა აქტიური განცხადება არ აქვს.</p>
      )}
    </>
  );
}
