import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { Suspense } from "react";
import { ArrowLeft } from "lucide-react";
import { updateListing } from "@/app/listings/actions";
import { ListingImageManager } from "@/components/listings/ListingImageManager";
import { FormMessage } from "@/components/auth/fields";
import { Container } from "@/components/ui/Container";
import { buttonClasses } from "@/components/ui/Button";
import { categories } from "@/lib/data/categories";
import { cities, districts } from "@/lib/data/locations";
import { getCurrentUser } from "@/lib/auth/session";
import { getListingById } from "@/lib/data/listings";
import { defaultLocale, getDictionary } from "@/lib/i18n";
import { routes } from "@/lib/routes";

const t = getDictionary(defaultLocale);
const inputClass = "h-11 w-full rounded-[var(--radius-control)] bg-paper px-3 text-sm text-ink outline-none ring-1 ring-line-strong focus:ring-2 focus:ring-ink";
const labelClass = "mb-1.5 block text-[13px] font-semibold text-ink-soft";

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
  const error = typeof query.error === "string" ? query.error : "";

  return (
    <Container className="py-10 sm:py-14">
      <Link href={`/listing/${listing.id}`} className="inline-flex items-center gap-2 text-sm font-semibold text-slate hover:text-ink"><ArrowLeft className="size-4" aria-hidden="true" />განცხადებაზე დაბრუნება</Link>
      <h1 className="type-display mt-6 text-3xl text-ink sm:text-4xl">განცხადების რედაქტირება</h1>
      {query.created === "1" && <div className="mt-5 max-w-3xl"><FormMessage tone="success">განცხადება შეიქმნა. ახლა შეგიძლია ფოტოებიც დაამატო.</FormMessage></div>}
      {isAdmin && !isOwner && <p className="mt-2 text-sm text-slate">ადმინისტრატორის რედაქტირების რეჟიმი</p>}
      {error && <div className="mt-5 max-w-3xl"><FormMessage tone="error">{error === "invalid" ? "შეამოწმე სავალდებულო ველები და ფასი." : "ცვლილებები ვერ შეინახა. სცადე თავიდან."}</FormMessage></div>}
      <div className="mt-7 max-w-3xl"><ListingImageManager listingId={listing.id} /></div>
      <form action={updateListing} className="mt-7 grid max-w-3xl gap-5 rounded-2xl p-5 ring-1 ring-line sm:grid-cols-2 sm:p-7">
        <input type="hidden" name="listingId" value={listing.id} />
        <label><span className={labelClass}>განცხადების ტიპი</span><select className={inputClass} name="type" defaultValue={listing.type} required><option value="sell">იყიდება</option><option value="exchange">იცვლება</option><option value="free">უფასოა</option><option value="wanted">ვეძებ</option></select></label>
        <label><span className={labelClass}>კატეგორია</span><select className={inputClass} name="category" defaultValue={listing.category} required>{categories.map(({ slug }) => <option key={slug} value={slug}>{t.categories[slug]}</option>)}</select></label>
        <label className="sm:col-span-2"><span className={labelClass}>სათაური</span><input className={inputClass} name="title" minLength={5} maxLength={120} required defaultValue={listing.title} /></label>
        <label className="sm:col-span-2"><span className={labelClass}>აღწერა</span><textarea className={`${inputClass} h-32 py-2`} name="description" maxLength={5000} defaultValue={listing.description ?? ""} /></label>
        <label><span className={labelClass}>ქალაქი</span><select className={inputClass} name="city" defaultValue={listing.location.citySlug} required>{cities.map((city) => <option key={city.slug} value={city.slug}>{city.name}</option>)}</select></label>
        <label><span className={labelClass}>უბანი</span><select className={inputClass} name="district" defaultValue={listing.location.districtSlug ?? ""}><option value="">არ არის მითითებული</option>{districts.map((district) => <option key={district.slug} value={district.slug}>{district.name}</option>)}</select></label>
        <label><span className={labelClass}>ფასი (₾)</span><input className={inputClass} name="price" type="number" min="0" step="1" defaultValue={listing.price ?? ""} /></label>
        <label><span className={labelClass}>ფასის ერთეული</span><select className={inputClass} name="priceUnit" defaultValue={listing.priceUnit ?? "item"}><option value="item">ერთეული</option><option value="hour">საათი</option><option value="visit">გამოძახება</option></select></label>
        <label><span className={labelClass}>მდგომარეობა</span><select className={inputClass} name="condition" defaultValue={listing.condition ?? ""}><option value="">არ არის მითითებული</option><option value="new">ახალი</option><option value="like-new">როგორც ახალი</option><option value="used">მეორადი</option></select></label>
        <label className="flex items-center gap-2 self-end pb-3 text-sm text-ink-soft"><input type="checkbox" name="negotiable" className="size-4 accent-saperavi" defaultChecked={listing.negotiable} />ფასი შეთანხმებით</label>
        <label className="sm:col-span-2"><span className={labelClass}>სანაცვლოდ</span><input className={inputClass} name="exchangeFor" maxLength={300} defaultValue={listing.exchangeFor ?? ""} /></label>
        <button type="submit" className={`${buttonClasses({ variant: "primary" })} sm:col-span-2`}>ცვლილებების შენახვა</button>
      </form>
    </Container>
  );
}
