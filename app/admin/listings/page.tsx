import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { ArrowLeft } from "lucide-react";
import { Button, buttonClasses } from "@/components/ui/Button";
import { Container } from "@/components/ui/Container";
import { Select } from "@/components/ui/Select";
import { FormMessage } from "@/components/auth/fields";
import { getCurrentUser } from "@/lib/auth/session";
import { categories } from "@/lib/data/categories";
import { cities, districts, formatLocation } from "@/lib/data/locations";
import { LISTING_PAGE_SIZE, parseRegisterFilters, registerQuery } from "@/lib/admin/listing-register";
import { formatGel } from "@/lib/format";
import { defaultLocale, getDictionary } from "@/lib/i18n";
import { logError } from "@/lib/log";
import { routes } from "@/lib/routes";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import type { CategorySlug } from "@/lib/types";

const t = getDictionary(defaultLocale);
export const metadata: Metadata = { title: "განცხადებების რეესტრი" };

const typeLabels: Record<string, string> = { sell: "იყიდება", exchange: "იცვლება", free: "უფასოა", wanted: "ვეძებ" };
const statusLabels: Record<string, string> = { draft: "შავი ვარიანტი", active: "აქტიური", reserved: "დაჯავშნილი", sold: "გაყიდული", expired: "ვადაგასული", removed: "წაშლილი" };
const conditionLabels: Record<string, string> = { new: "ახალი", "like-new": "თითქმის ახალი", used: "მეორადი" };
const sortLabels: Record<string, string> = { new: "ახალი ჯერ", old: "ძველი ჯერ", views: "ნახვებით", price_asc: "ფასი: ზრდადი", price_desc: "ფასი: კლებადი" };

const dateFmt = new Intl.DateTimeFormat("ka-GE", { day: "numeric", month: "short", year: "numeric", timeZone: "Asia/Tbilisi" });

interface RegisterRow {
  id: string;
  listing_no: number;
  title: string;
  type: string;
  status: string;
  removed_by_admin: boolean;
  category_slug: CategorySlug;
  city_slug: string;
  district_slug: string | null;
  district_custom: string | null;
  price_gel: number | null;
  views: number;
  photo_count: number;
  created_at: string;
  owner_id: string;
  owner_name: string;
  owner_email: string | null;
  owner_phone: string | null;
  owner_suspended: boolean;
  total_count: number;
}

const inputClass = "h-11 w-full rounded-[var(--radius-control)] bg-paper px-3 text-sm text-ink ring-1 ring-line hover:ring-line-strong";

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return <label className="block text-xs font-semibold text-slate"><span className="mb-1 block">{label}</span>{children}</label>;
}

function Choice({ name, label, value, options, all = "ყველა" }: { name: string; label: string; value: string | undefined; options: Array<[string, string]>; all?: string | null }) {
  return (
    <div className="text-xs font-semibold text-slate">
      <span className="mb-1 block">{label}</span>
      <div className="h-11 font-normal">
        <Select name={name} defaultValue={value ?? (all === null ? options[0][0] : "")} aria-label={label}>
          {all !== null && <option value="">{all}</option>}
          {options.map(([v, text]) => <option key={v} value={v}>{text}</option>)}
        </Select>
      </div>
    </div>
  );
}

export default function AdminListingsPage({ searchParams }: PageProps<"/admin/listings">) {
  return (
    <Container className="py-10 sm:py-14">
      <Suspense fallback={<div className="min-h-64 animate-pulse rounded-2xl bg-mist" />}>
        <Register searchParams={searchParams} />
      </Suspense>
    </Container>
  );
}

async function Register({ searchParams }: { searchParams: PageProps<"/admin/listings">["searchParams"] }) {
  const [user, params] = await Promise.all([getCurrentUser(), searchParams]);
  if (!user) redirect(routes.loginThen(routes.adminListings));
  if (user.role !== "admin") redirect(routes.account);
  const supabase = await createSupabaseServerClient();
  if (!supabase) redirect(routes.account);

  const { filters, page } = parseRegisterFilters(params);
  const { data, error } = await supabase.rpc("admin_list_listings", {
    p_filters: filters,
    p_limit: LISTING_PAGE_SIZE,
    p_offset: (page - 1) * LISTING_PAGE_SIZE,
  });
  if (error) logError("Admin listing register failed", error);
  const rows = (data ?? []) as RegisterRow[];
  const total = Number(rows[0]?.total_count ?? 0);
  const pages = Math.max(1, Math.ceil(total / LISTING_PAGE_SIZE));
  const pageHref = (p: number) => `${routes.adminListings}${registerQuery(filters, p)}`;

  return (
    <div>
      <Link href={routes.admin} className="inline-flex items-center gap-2 text-sm font-semibold text-slate hover:text-ink">
        <ArrowLeft className="size-4" aria-hidden="true" /> {t.adminPage.title}
      </Link>
      <h1 className="type-display mt-6 text-3xl text-ink">განცხადებების რეესტრი</h1>

      {/* A plain GET form: every filtered view has its own address. The key resets the fields when the address changes. */}
      <form key={registerQuery(filters, 1)} action={routes.adminListings} className="mt-6 grid grid-cols-2 gap-3 rounded-2xl p-5 ring-1 ring-line md:grid-cols-3 lg:grid-cols-4">
        {filters.owner_id && <input type="hidden" name="owner_id" value={filters.owner_id} />}
        <Field label="განცხადების №"><input name="number" inputMode="numeric" defaultValue={filters.number} className={inputClass} /></Field>
        <Field label="სათაური ან აღწერა"><input name="q" defaultValue={filters.q} maxLength={80} className={inputClass} /></Field>
        <Field label="მომხმარებელი (სახელი, ელ-ფოსტა, ტელ.)"><input name="owner" defaultValue={filters.owner} maxLength={80} className={inputClass} /></Field>
        <Choice name="type" label="ტიპი" value={filters.type} options={Object.entries(typeLabels)} />
        <Choice name="status" label="სტატუსი" value={filters.status} options={Object.entries(statusLabels)} />
        <Choice name="category" label="კატეგორია" value={filters.category} options={categories.map((c) => [c.slug, t.categories[c.slug]])} />
        <Choice name="city" label="ქალაქი" value={filters.city} options={cities.map((c) => [c.slug, c.name])} />
        <Choice name="district" label="უბანი" value={filters.district} options={districts.map((d) => [d.slug, d.name])} />
        <Choice name="condition" label="მდგომარეობა" value={filters.condition} options={Object.entries(conditionLabels)} />
        <Field label="ფასი -დან (₾)"><input name="min_price" type="number" min={0} defaultValue={filters.min_price} className={inputClass} /></Field>
        <Field label="ფასი -მდე (₾)"><input name="max_price" type="number" min={0} defaultValue={filters.max_price} className={inputClass} /></Field>
        <Field label="დამატებულია -დან"><input name="from" type="date" defaultValue={filters.from} className={inputClass} /></Field>
        <Field label="დამატებულია -მდე"><input name="to" type="date" defaultValue={filters.to} className={inputClass} /></Field>
        <Choice name="photos" label="ფოტო" value={filters.photos} options={[["yes", "ფოტოთი"], ["no", "ფოტოს გარეშე"]]} />
        <Choice name="flag" label="მოდერაცია" value={filters.flag} options={[["removed_by_admin", "ადმინის წაშლილი"], ["owner_suspended", "შეჩერებული მომხმარებლის"]]} />
        <Choice name="sort" label="დალაგება" value={filters.sort} options={Object.entries(sortLabels)} all={null} />
        <div className="col-span-full flex flex-wrap gap-2">
          <Button type="submit">გაფილტვრა</Button>
          <Link href={routes.adminListings} className={buttonClasses({ variant: "secondary" })}>გასუფთავება</Link>
        </div>
      </form>

      {filters.owner_id && <p className="mt-4 text-sm text-slate">ნაჩვენებია ერთი მომხმარებლის განცხადებები{rows[0] ? `: ${rows[0].owner_name}` : ""}.</p>}

      {error ? (
        <div className="mt-6"><FormMessage tone="error">რეესტრი ვერ ჩაიტვირთა. გადაამოწმე, გაშვებულია თუ არა supabase/migrations/0028_listing_numbers.sql Supabase-ში.</FormMessage></div>
      ) : rows.length === 0 ? (
        <p className="mt-6 rounded-2xl p-6 text-sm text-slate ring-1 ring-line">
          განცხადება ვერ მოიძებნა.{page > 1 && <> <Link href={pageHref(1)} className="font-semibold text-ink underline">პირველ გვერდზე დაბრუნება</Link></>}
        </p>
      ) : (
        <section className="mt-6 overflow-hidden rounded-2xl ring-1 ring-line" aria-label="განცხადებები">
          <p className="border-b border-line bg-paper px-4 py-3 text-sm font-semibold text-ink">სულ: {total}</p>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[960px] text-left text-sm">
              <thead className="bg-mist text-xs uppercase tracking-wide text-slate">
                <tr>{["№", "განცხადება", "მომხმარებელი", "ტიპი / სტატუსი", "ადგილი", "ფასი", "ფოტო", "ნახვა", "დაემატა"].map((h) => <th key={h} scope="col" className="px-4 py-3">{h}</th>)}</tr>
              </thead>
              <tbody className="divide-y divide-line">
                {rows.map((r) => (
                  <tr key={r.id} className="bg-paper align-top">
                    <td className="px-4 py-4 font-bold text-ink">{r.listing_no}</td>
                    <td className="max-w-xs px-4 py-4">
                      <Link href={routes.listing(r.id)} className="font-semibold text-ink hover:underline">{r.title}</Link>
                      <p className="mt-0.5 text-xs text-slate">{t.categories[r.category_slug] ?? r.category_slug}</p>
                      <Link href={routes.editListing(r.id)} className="mt-1 inline-block text-xs font-semibold text-saperavi underline">რედაქტირება</Link>
                    </td>
                    <td className="px-4 py-4">
                      <Link href={routes.adminUser(r.owner_id)} className="font-semibold text-ink hover:underline">{r.owner_name}</Link>
                      <p className="mt-0.5 text-xs text-slate">{r.owner_email ?? "—"}</p>
                      <p className="text-xs text-slate">{r.owner_phone ?? ""}</p>
                      {r.owner_suspended && <p className="text-xs font-semibold text-sell">შეჩერებული</p>}
                    </td>
                    <td className="px-4 py-4 text-ink-soft">
                      {typeLabels[r.type] ?? r.type}
                      <p className="text-xs text-slate">{statusLabels[r.status] ?? r.status}{r.removed_by_admin ? " (ადმინი)" : ""}</p>
                    </td>
                    <td className="px-4 py-4 text-ink-soft">{formatLocation(r.city_slug, r.district_slug ?? undefined, r.district_custom ?? undefined)}</td>
                    <td className="px-4 py-4 text-ink-soft">{r.price_gel === null ? "—" : formatGel(r.price_gel)}</td>
                    <td className="px-4 py-4 text-ink-soft">{r.photo_count}</td>
                    <td className="px-4 py-4 text-ink-soft">{r.views}</td>
                    <td className="px-4 py-4 text-ink-soft">{dateFmt.format(new Date(r.created_at))}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {pages > 1 && rows.length > 0 && (
        <nav className="mt-4 flex items-center justify-between gap-3 text-sm" aria-label="გვერდები">
          {page > 1 ? <Link href={pageHref(page - 1)} className={buttonClasses({ variant: "secondary", size: "sm" })}>წინა</Link> : <span />}
          <span className="text-slate">{page} / {pages}</span>
          {page < pages ? <Link href={pageHref(page + 1)} className={buttonClasses({ variant: "secondary", size: "sm" })}>შემდეგი</Link> : <span />}
        </nav>
      )}
    </div>
  );
}
