import { ContactApps } from "@/components/listings/ContactApps";
import { ListingGallery } from "@/components/listings/ListingGallery";
import { ListingMap } from "@/components/map/ListingMap";
import { ShareButtons } from "@/components/listings/ShareButtons";
import { ReportButton } from "@/components/reports/ReportButton";
import type { Metadata } from "next";
import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { MapPin, Pencil } from "lucide-react";
import { checkoutListing } from "@/app/account/actions";
import { ListingChat } from "@/components/messages/ListingChat";
import { getCurrentUser } from "@/lib/auth/session";
import { ListingViewed } from "@/components/analytics/ListingViewed";
import { ViewCounter } from "@/components/listings/ViewCounter";
import { Container } from "@/components/ui/Container";
import { buttonClasses } from "@/components/ui/Button";
import { getSiteDictionary } from "@/lib/i18n/site";
import { getPlatformSettings, isListingVisible } from "@/lib/platform-settings";
import { BackButton } from "@/components/ui/BackButton";
import { ListingPinControls } from "@/components/listings/ListingPinControls";
import { ListingStatusControls, statusLabel } from "@/components/listings/ListingStatusControls";
import { formatGel } from "@/lib/format";
import { formatLocation } from "@/lib/data/locations";
import { routes } from "@/lib/routes";
import { getListingById, getSimilarListings } from "@/lib/data/listings";
import { ListingCard } from "@/components/listings/ListingCard";
import { ListingGrid } from "@/components/listings/ListingGrid";
import { listingNow } from "@/lib/data/sample-listings";
import type { Listing } from "@/lib/types";
import { sampleListings } from "@/lib/data/sample-listings";
import { ListingMedia } from "@/components/listings/ListingMedia";

const pinNotices: Record<string, string> = {
  pinned: "განცხადება გამორჩეულია.",
  removed: "გამორჩეულობა მოიხსნა.",
  inactive: "გამორჩეული შეიძლება მხოლოდ აქტიური განცხადება იყოს.",
  invalid: "აირჩიე ვადა.",
  error: "ვერ შესრულდა. შეამოწმე, გაშვებულია თუ არა მიგრაცია 0031.",
};

export function generateStaticParams() {
  return sampleListings.map((l) => ({ id: l.id }));
}

export async function generateMetadata({ params }: PageProps<"/listing/[id]">): Promise<Metadata> {
  const { id } = await params;
  const listing = await getListingById(id);
  if (!listing) return { title: undefined };
  const description = (listing.description || `${listing.title} — გაცვლა-გამოცვლა`).replace(/\s+/g, " ").slice(0, 200);
  const image = listing.images[0];
  return {
    title: listing.title,
    description,
    alternates: { canonical: `/listing/${listing.id}` },
    openGraph: { title: listing.title, description, type: "website", url: `/listing/${listing.id}`, ...(image ? { images: [{ url: image }] } : {}) },
    twitter: { card: image ? "summary_large_image" : "summary", title: listing.title, description },
  };
}

export default function ListingPage({ params, searchParams }: PageProps<"/listing/[id]">) {
  return <Suspense fallback={<div className="min-h-[130svh]" />}><ListingContent params={params} searchParams={searchParams} /></Suspense>;
}

async function ListingContent({ params, searchParams }: { params: PageProps<"/listing/[id]">["params"]; searchParams: PageProps<"/listing/[id]">["searchParams"] }) {
  const [{ id }, query, user, settings] = await Promise.all([params, searchParams, getCurrentUser(), getPlatformSettings()]);
  const chatNotice = query.chat === "limit" ? "ძალიან ბევრ შეტყობინებას აგზავნი. ცოტა ხანში სცადე." : query.chat === "blocked" ? "ამ მომხმარებელთან მიმოწერა შეუძლებელია." : query.chat === "error" ? "შეტყობინება ვერ გაიგზავნა. სცადე თავიდან." : query.chat === "invalid" ? "შეტყობინება ცარიელია ან ძალიან გრძელია." : query.deal === "unavailable" ? "ეს მოქმედება ახლა შეუძლებელია: ნივთი აღარ არის ხელმისაწვდომი ან მოთხოვნა უკვე გაგზავნილია." : query.deal === "error" ? "მოქმედება ვერ შესრულდა. სცადე თავიდან." : undefined;
  const t = getSiteDictionary(settings);
  const listing = await getListingById(id);
  if (!listing) notFound();
  const status = listing.status ?? "active";
  const hiddenByLaunchMode = !isListingVisible(settings, listing);
  const canSeePrice = settings.paymentsEnabled && listing.type !== "free";
  const isLiveListing = /^[0-9a-f]{8}-[0-9a-f-]{27}$/i.test(listing.id) && !!listing.ownerId;
  const isOwner = !!user && listing.ownerId === user.id;
  // Deleted by the owner: no longer theirs to open (the row is kept for 30 days, see migration 0029).
  if (isOwner && user.role !== "admin" && status === "removed" && !listing.removedByAdmin) notFound();
  return (
    <Container className="py-10 sm:py-14">
      <BackButton fallbackHref={routes.home} />
      <div className="mt-6 grid gap-8 lg:grid-cols-[minmax(0,1fr)_minmax(300px,380px)]">
        {isLiveListing && !isOwner && <ViewCounter listingId={listing.id} />}
        {isLiveListing && !isOwner && user?.role !== "admin" && <ListingViewed listingId={listing.id} listingType={listing.type} category={listing.category} />}
        <article className="rounded-[28px] p-6 surface sm:p-8">
          {(isOwner || user?.role === "admin") && hiddenByLaunchMode && <p className="mb-5 rounded-[20px] surface-tint p-4 text-sm text-slate">ეს განცხადება დროებით დამალულია — ფასიანი გაყიდვა მალე დაემატება.</p>}
          {user?.role === "admin" && typeof query.pin === "string" && pinNotices[query.pin] && <p className="mb-5 rounded-xl bg-saperavi-tint p-4 text-sm font-semibold text-saperavi">{pinNotices[query.pin]}</p>}
          {status !== "active" && <p className="mb-5 rounded-[20px] surface-tint p-4 text-sm font-semibold text-ink">{statusLabel(status, listing.type)}</p>}
          {listing.images.length ? <ListingGallery images={listing.images} title={listing.title} /> : <ListingMedia listing={listing} alt={listing.title} className="mb-6 rounded-xl" sizes="(min-width: 1024px) 60vw, 100vw" />}
          <p className="text-sm font-semibold text-saperavi">{t.listingTypes[listing.type]} · {t.categories[listing.category]}</p>
          {listing.number != null && <p className="mt-1 text-xs text-muted">განცხადება № {listing.number}</p>}
          <h1 className="type-display mt-3 text-3xl text-ink sm:text-4xl">{listing.title}</h1>
          <p className="mt-4 flex items-center gap-2 text-sm text-slate"><MapPin className="size-4" aria-hidden="true" />{formatLocation(listing.location.citySlug, listing.location.districtSlug, listing.location.districtCustom)}</p>
          {isLiveListing && !isOwner && user?.role !== "admin" && status === "active" && <a href="#contact" className={`${buttonClasses({ variant: "primary" })} mt-5 w-full sm:w-auto`}>{listing.type === "free" ? "დაუკავშირდი მჩუქებელს" : listing.type === "wanted" ? "მაქვს ის, რასაც ეძებ" : listing.type === "sell" ? "დაუკავშირდი გამყიდველს" : "დაუკავშირდი და შესთავაზე გაცვლა"}</a>}
          <div className="mt-7 border-t border-line pt-6">
            <h2 className="type-heading text-lg text-ink">აღწერა</h2>
            <p className="mt-3 whitespace-pre-wrap text-[15px] leading-relaxed text-ink-soft">{listing.description || "აღწერა არ არის მითითებული."}</p>
            {listing.exchangeFor && <p className="mt-4 text-sm text-ink"><span className="font-semibold">სანაცვლოდ:</span> {listing.exchangeFor}</p>}
            {listing.lat != null && listing.lng != null && !listing.coordsEstimated && <div className="mt-6"><h2 className="type-heading mb-3 text-lg text-ink">დაახლოებითი ადგილმდებარეობა</h2><ListingMap lat={listing.lat} lng={listing.lng} /></div>}
          </div>
        </article>
        <aside id="contact" className="h-fit scroll-mt-24 rounded-[28px] surface-tint p-6 sm:p-7">
          <p className="text-sm font-semibold text-ink">{listing.type === "free" ? t.listing.free : listing.type === "exchange" && !canSeePrice ? (listing.exchangeFor ? `${t.listing.exchange}: ${listing.exchangeFor}` : t.listing.exchange) : !canSeePrice ? t.listingTypes[listing.type] : listing.price == null ? t.listing.priceOnRequest : formatGel(listing.price)}</p>
          {canSeePrice && listing.negotiable && <p className="mt-1 text-xs text-slate">{t.listing.negotiable}</p>}
          {!isLiveListing ? <p className="mt-5 rounded-xl bg-paper p-4 text-sm leading-relaxed text-slate ring-1 ring-line">ეს სანიმუშო განცხადებაა. რეალური ყიდვა და მიმოწერა გამოჩნდება ბაზაში შენახულ განცხადებებზე.</p> : !user ? <Link href={routes.loginThen(`/listing/${listing.id}`)} className={`${buttonClasses({ variant: "primary" })} mt-5 w-full`}>შედი და დაუკავშირდი</Link> : isOwner || user.role === "admin" ? <div className="mt-5 space-y-3"><p className="text-sm text-slate">{isOwner ? "ეს შენი განცხადებაა." : "ადმინისტრატორის ხედი."}</p><Link href={routes.editListing(listing.id)} className={`${buttonClasses({ variant: "primary" })} w-full`}><Pencil className="size-4" aria-hidden="true" /> განცხადების რედაქტირება</Link>{isOwner && <Link href="/messages" className={`${buttonClasses({ variant: "secondary" })} w-full`}>მიმოწერები და მოთხოვნები</Link>}{isOwner && <ListingStatusControls listingId={listing.id} type={listing.type} status={status} removedByAdmin={listing.removedByAdmin} returnTo={`/listing/${listing.id}`} />}{!isOwner && <ListingStatusControls listingId={listing.id} type={listing.type} status={status} returnTo={`/listing/${listing.id}`} asAdmin />}{user?.role === "admin" && isLiveListing && status === "active" && !listing.removedByAdmin && <ListingPinControls listingId={listing.id} pinnedUntil={listing.pinnedUntil} />}</div> : (
            <div className="mt-5 space-y-3">
              {settings.paymentsEnabled && status === "active" && listing.type === "sell" && listing.price && listing.price > 0 && <form action={checkoutListing}><input type="hidden" name="listingId" value={listing.id} /><button className={`${buttonClasses({ variant: "primary" })} w-full`} type="submit">ყიდვა · ბარათით გადახდა</button></form>}
              {status === "active" || status === "reserved" || status === "sold" ? <ListingChat listing={{ id: listing.id, title: listing.title, type: listing.type, status }} userId={user.id} notice={chatNotice} /> : null}
              {status === "active" || status === "reserved" ? <Suspense fallback={null}><ContactApps listingId={listing.id} title={listing.title} /></Suspense> : null}
            </div>
          )}
          {isLiveListing && listing.ownerId && <Link href={`/u/${listing.ownerId}`} className="mt-4 block text-sm font-semibold text-ink underline underline-offset-4 hover:text-saperavi">{listing.type === "free" ? "მჩუქებლის" : "გამყიდველის"} გვერდი და სხვა განცხადებები</Link>}
          {isLiveListing && status === "active" && <ShareButtons title={listing.title} path={`/listing/${listing.id}`} />}
          {isLiveListing && !isOwner && <ReportButton listingId={listing.id} returnTo={`/listing/${listing.id}`} status={typeof query.report === "string" ? query.report : undefined} />}
          <p className="mt-4 text-xs leading-relaxed text-muted">{settings.paymentsEnabled ? "გადახდა უსაფრთხოდ მუშავდება საქართველოს ბანკის გადახდის გვერდზე." : "შეხვედრისას აირჩიე საჯარო ადგილი და ნივთი გადასცემამდე შეამოწმე."}</p>
        </aside>
      </div>
      {isLiveListing && status === "active" && <Suspense fallback={null}><SimilarListings listing={listing} /></Suspense>}
    </Container>
  );
}

async function SimilarListings({ listing }: { listing: Listing }) {
  const [settings, items] = await Promise.all([getPlatformSettings(), getSimilarListings(listing)]);
  if (!items.length) return null;
  const t = getSiteDictionary(settings);
  const now = listingNow();
  return (
    <section className="mt-12 border-t border-line pt-8" aria-labelledby="similar-title">
      <h2 id="similar-title" className="type-heading text-xl text-ink">მსგავსი განცხადებები</h2>
      <ListingGrid className="mt-5">{items.map((l) => <ListingCard key={l.id} listing={l} t={t} now={now} />)}</ListingGrid>
    </section>
  );
}
