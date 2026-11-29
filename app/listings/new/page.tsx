import type { Metadata } from "next";
import { Suspense } from "react";
import { FormMessage } from "@/components/auth/fields";
import { Container } from "@/components/ui/Container";
import { buttonClasses } from "@/components/ui/Button";
import { createListing } from "@/app/listings/new/actions";
import { RequireUser } from "@/components/auth/RequireUser";
import { cities, districts } from "@/lib/data/locations";
import { categories } from "@/lib/data/categories";
import { defaultLocale, getDictionary } from "@/lib/i18n";
import { routes } from "@/lib/routes";

export const metadata: Metadata = { title: "განცხადების დამატება" };
const t = getDictionary(defaultLocale);
const inputClass = "h-11 w-full rounded-[var(--radius-control)] bg-paper px-3 text-sm text-ink outline-none ring-1 ring-line-strong focus:ring-2 focus:ring-ink";
const labelClass = "mb-1.5 block text-[13px] font-semibold text-ink-soft";

export default function NewListingPage({ searchParams }: PageProps<"/listings/new">) {
  return <Suspense fallback={<div className="min-h-[60vh]" />}><NewListingContent searchParams={searchParams} /></Suspense>;
}

async function NewListingContent({ searchParams }: { searchParams: PageProps<"/listings/new">["searchParams"] }) {
  const params = await searchParams;
  const error = typeof params.error === "string" ? params.error : "";
  return (
    <RequireUser returnTo={routes.newListing}>
      <Container className="py-10 sm:py-14">
        <h1 className="type-display text-3xl text-ink sm:text-4xl">განცხადების დამატება</h1>
        <p className="mt-2 text-sm text-slate">შეავსე ინფორმაცია, რომ მყიდველებმა ან დაინტერესებულმა ადამიანებმა მოგწერონ.</p>
        {error && <div className="mt-5"><FormMessage tone="error">{error === "invalid" ? "შეამოწმე სავალდებულო ველები და ფასი." : error === "setup" ? "განცხადებების ბაზა ჯერ არ არის დაყენებული. გაუშვი Supabase-ის README-ში აღწერილი მიგრაციები." : "განცხადება ვერ შეინახა. გადაამოწმე ბაზის მიგრაციები."}</FormMessage></div>}
        <form action={createListing} className="mt-7 grid max-w-3xl gap-5 rounded-2xl p-5 ring-1 ring-line sm:grid-cols-2 sm:p-7">
          <label><span className={labelClass}>განცხადების ტიპი</span><select className={inputClass} name="type" defaultValue="sell" required><option value="sell">იყიდება</option><option value="exchange">იცვლება</option><option value="free">უფასოა</option><option value="wanted">ვეძებ</option></select></label>
          <label><span className={labelClass}>კატეგორია</span><select className={inputClass} name="category" required>{categories.map(({ slug }) => <option key={slug} value={slug}>{t.categories[slug]}</option>)}</select></label>
          <label className="sm:col-span-2"><span className={labelClass}>სათაური</span><input className={inputClass} name="title" minLength={5} maxLength={120} required placeholder="მაგ.: iPhone 14 Pro, 256 GB" /></label>
          <label className="sm:col-span-2"><span className={labelClass}>აღწერა</span><textarea className={`${inputClass} h-32 py-2`} name="description" maxLength={5000} placeholder="მდგომარეობა, მახასიათებლები და სხვა მნიშვნელოვანი ინფორმაცია" /></label>
          <label><span className={labelClass}>ქალაქი</span><select className={inputClass} name="city" defaultValue="tbilisi" required>{cities.map((city) => <option key={city.slug} value={city.slug}>{city.name}</option>)}</select></label>
          <label><span className={labelClass}>თბილისის უბანი</span><select className={inputClass} name="district" defaultValue=""><option value="">არ არის მითითებული</option>{districts.map((district) => <option key={district.slug} value={district.slug}>{district.name}</option>)}</select></label>
          <label><span className={labelClass}>ფასი (₾)</span><input className={inputClass} name="price" type="number" min="0" step="1" placeholder="მაგ.: 250" /></label>
          <label><span className={labelClass}>ფასის ერთეული</span><select className={inputClass} name="priceUnit" defaultValue="item"><option value="item">ერთეული</option><option value="hour">საათი</option><option value="visit">გამოძახება</option></select></label>
          <label><span className={labelClass}>მდგომარეობა</span><select className={inputClass} name="condition" defaultValue=""><option value="">არ არის მითითებული</option><option value="new">ახალი</option><option value="like-new">როგორც ახალი</option><option value="used">მეორადი</option></select></label>
          <label className="flex items-center gap-2 self-end pb-3 text-sm text-ink-soft"><input type="checkbox" name="negotiable" className="size-4 accent-saperavi" />ფასი შეთანხმებით</label>
          <label className="sm:col-span-2"><span className={labelClass}>გაცვლის სურვილი</span><input className={inputClass} name="exchangeFor" maxLength={300} placeholder="შეავსე, თუ ნივთს ცვლი" /></label>
          <button type="submit" className={`${buttonClasses({ variant: "primary" })} sm:col-span-2`}>განცხადების გამოქვეყნება</button>
        </form>
      </Container>
    </RequireUser>
  );
}
