import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { Suspense } from "react";
import { updateListing } from "@/app/listings/actions";
import { ListingImageManager } from "@/components/listings/ListingImageManager";
import { FormMessage } from "@/components/auth/fields";
import { Container } from "@/components/ui/Container";
import { BackButton } from "@/components/ui/BackButton";
import { ListingForm } from "@/components/listings/ListingForm";
import { ListingStatusControls, statusLabel } from "@/components/listings/ListingStatusControls";
import { getPlatformSettings } from "@/lib/platform-settings";
import { listingFieldMessage, type ListingFieldError } from "@/lib/validation/listing";
import { getCurrentUser } from "@/lib/auth/session";
import { getListingById } from "@/lib/data/listings";
import { routes } from "@/lib/routes";


export async function generateMetadata({ params }: PageProps<"/listing/[id]/edit">): Promise<Metadata> {
  const { id } = await params;
  const listing = await getListingById(id);
  return { title: listing ? `განცხადების რედაქტირება — ${listing.title}` : "განცხადების რედაქტირება" };
}

export default function EditListingPage({ params, searchParams }: PageProps<"/listing/[id]/edit">) {
  return <Suspense fallback={<div className="min-h-[60vh]" />}><EditListingContent params={params} searchParams={searchParams} /></Suspense>;
}

async function EditListingContent({ params, searchParams }: {
  params: PageProps<"/listing/[id]/edit">["params"];
  searchParams: PageProps<"/listing/[id]/edit">["searchParams"];
}) {
  const [{ id }, query, user] = await Promise.all([params, searchParams, getCurrentUser()]);
  if (!user) redirect(routes.loginThen(`/listing/${id}/edit`));
  const listing = await getListingById(id);
  if (!listing?.ownerId) notFound();
  const isOwner = listing.ownerId === user.id;
  const isAdmin = user.role === "admin";
  if (!isOwner && !isAdmin) redirect(routes.account);
  if (!isAdmin && listing.status === "removed" && !listing.removedByAdmin) notFound();
  const error = typeof query.error === "string" ? query.error : "";
  const field = typeof query.field === "string" ? query.field as ListingFieldError : null;
  const settings = await getPlatformSettings();
  const locked = !isAdmin && (["reserved", "sold", "removed"].includes(listing.status ?? "active") || Boolean(listing.removedByAdmin));

  return (
    <Container className="py-10 sm:py-14">
      <BackButton fallbackHref={`/listing/${listing.id}`} label="განცხადებაზე დაბრუნება" />
      <h1 className="type-display mt-6 text-3xl text-ink sm:text-4xl">განცხადების რედაქტირება</h1>
      {query.created === "1" && <div className="mt-5 max-w-3xl"><FormMessage tone="success">განცხადება შეიქმნა და უკვე ჩანს საიტზე. ქვემოთ დაამატე ფოტოები — ფოტოიანი განცხადება ბევრად უფრო ხშირად იპოვნება.</FormMessage></div>}
      {query.photos === "failed" && <div className="mt-5 max-w-3xl"><FormMessage tone="error">განცხადება შეიქმნა, მაგრამ ფოტოები ვერ აიტვირთა. ქვემოთ სცადე ისევ.</FormMessage></div>}
      {isAdmin && !isOwner && <p className="mt-2 text-sm text-slate">ადმინისტრატორის რედაქტირების რეჟიმი</p>}
      {error && <div className="mt-5 max-w-3xl"><FormMessage tone="error">{error === "invalid" ? ((field && listingFieldMessage[field]) || "შეამოწმე სავალდებულო ველები.") : error === "blocked" ? "ეს განცხადება ვერ შეინახა: ავტომობილები, უძრავი ქონება და აკრძალული ნივთები ამ საიტზე არ გამოიქვეყნება." : error === "locked" ? "დაჯავშნილი, დასრულებული ან წაშლილი განცხადების რედაქტირება შეუძლებელია." : "ცვლილებები ვერ შეინახა. სცადე თავიდან."}</FormMessage></div>}
      <div className="mt-7 max-w-3xl"><ListingImageManager listingId={listing.id} check={process.env.GEMINI_API_KEY ? { type: listing.type, title: listing.title, description: listing.description ?? "" } : undefined} /></div>
      {locked ? (
        <div className="mt-7 max-w-3xl rounded-2xl p-5 ring-1 ring-line">
          <p className="text-sm text-slate">ამ განცხადების რედაქტირება ახლა შეუძლებელია ({statusLabel(listing.status ?? "active", listing.type)}).</p>
          <div className="mt-3"><ListingStatusControls listingId={listing.id} type={listing.type} status={listing.status ?? "active"} removedByAdmin={listing.removedByAdmin} returnTo={`/listing/${listing.id}/edit`} /></div>
        </div>
      ) : (
        <ListingForm action={updateListing} settings={settings} listing={listing} submitLabel="ცვლილებების შენახვა" />
      )}
      {!locked && isOwner && (
        <div className="mt-6 max-w-3xl rounded-2xl p-5 ring-1 ring-line">
          <h2 className="text-[15px] font-semibold text-ink">განცხადების სტატუსი</h2>
          <div className="mt-3"><ListingStatusControls listingId={listing.id} type={listing.type} status={listing.status ?? "active"} returnTo={routes.account} /></div>
        </div>
      )}
    </Container>
  );
}
