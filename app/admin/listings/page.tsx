import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { deleteListings } from "@/app/admin/listings/actions";
import { DELETE_FORM_ID, DeleteSelectedButton, SelectAll, SelectRow } from "@/components/admin/ListingSelection";
import { Button, buttonClasses } from "@/components/ui/Button";
import { FormMessage } from "@/components/auth/fields";
import { getCurrentUser } from "@/lib/auth/session";
import { categories } from "@/lib/data/categories";
import { cities, districts, formatLocation } from "@/lib/data/locations";
import { LISTING_PAGE_SIZE, conditionLabels, parseRegisterFilters, registerQuery, sortLabels, statusLabels, typeLabels, type RegisterRow } from "@/lib/admin/listing-register";
import { formatGel } from "@/lib/format";
import { defaultLocale, getDictionary } from "@/lib/i18n";
import { logError } from "@/lib/log";
import { routes } from "@/lib/routes";
import { createSupabaseServerClient } from "@/lib/supabase/server";

const t = getDictionary(defaultLocale);
export const metadata: Metadata = { title: "განცხადებების რეესტრი" };

const dateFmt = new Intl.DateTimeFormat("ka-GE", { day: "numeric", month: "short", year: "numeric", timeZone: "Asia/Tbilisi" });

const controlClass = "h-8 w-full min-w-20 rounded-full bg-white/85 px-2.5 text-xs font-normal normal-case text-ink outline-none ring-1 ring-white focus:ring-2 focus:ring-saperavi";
const headClass = "border-b border-white/80 bg-[#e9f6f3]/90 px-3 py-2.5 text-left font-bold text-ink backdrop-blur";
const filterClass = "border-b border-white/80 bg-[#f1eefc]/90 p-1.5 align-top backdrop-blur";
const cellClass = "border-b border-white/70 px-3 py-2 whitespace-nowrap";

const headings = ["№", "განცხადება", "კატეგორია", "მომხმარებელი", "ელ-ფოსტა", "ტელეფონი", "ტიპი", "სტატუსი", "ქალაქი", "უბანი", "მდგომარეობა", "ფასი", "ფოტო", "ნახვა", "დაემატა"];

function Choice({ name, label, value, options, all = "ყველა" }: { name: string; label: string; value: string | undefined; options: Array<[string, string]>; all?: string | null }) {
  return (
    <select name={name} aria-label={label} defaultValue={value ?? (all === null ? options[0][0] : "")} className={controlClass}>
      {all !== null && <option value="">{all}</option>}
      {options.map(([v, text]) => <option key={v} value={v}>{text}</option>)}
    </select>
  );
}

function Input({ name, label, value, type = "text", placeholder }: { name: string; label: string; value: string | undefined; type?: "text" | "number" | "date"; placeholder?: string }) {
  return <input name={name} type={type} min={type === "number" ? 0 : undefined} maxLength={80} aria-label={label} placeholder={placeholder} defaultValue={value} className={controlClass} />;
}

/** A full-window sheet, opened in its own tab from the admin panel: it covers the site header and footer. */
function Sheet({ children }: { children: React.ReactNode }) {
  return <div className="fixed inset-0 z-[1500] flex flex-col bg-[linear-gradient(135deg,#e3f7f4,#f5f3ff_50%,#fff6dc)] p-2 text-[13px] text-ink sm:p-3">{children}</div>;
}

export default function AdminListingsPage({ searchParams }: PageProps<"/admin/listings">) {
  return (
    <Suspense fallback={<Sheet><div className="flex-1 animate-pulse bg-mist" /></Sheet>}>
      <Register searchParams={searchParams} />
    </Suspense>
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

  // Rows of one user show that user's name in the title bar.
  const ownerName = filters.owner_id ? rows[0]?.owner_name : undefined;

  return (
    <Sheet>
      <div className="flex flex-wrap items-center gap-3 px-3 py-1.5 empty:hidden">
        <form id={DELETE_FORM_ID} action={deleteListings}>
          <input type="hidden" name="returnQuery" value={registerQuery(filters, page)} />
          <DeleteSelectedButton key={rows.map((r) => r.id).join()} />
        </form>
        {typeof params.deleted === "string" && /^\d+$/.test(params.deleted) && <p className="font-semibold" role="status">წაიშალა: {params.deleted}.</p>}
        {typeof params.kept === "string" && /^\d+$/.test(params.kept) && <p className="text-danger">არ წაიშალა (გადახდის შეკვეთა აქვს): {params.kept}.</p>}
        {params.photos === "left" && <p className="text-danger">ზოგი ფოტოს ფაილი საცავში დარჩა.</p>}
        {params.failed === "1" && <p className="text-danger" role="alert">წაშლა ვერ შესრულდა. გადაამოწმე, გაშვებულია თუ არა 0030 მიგრაცია.</p>}
      </div>
      {/* A plain GET form: every filtered view has its own address. The key resets the fields when the address changes. */}
      <form key={registerQuery(filters, 1)} action={routes.adminListings} className="surface flex min-h-0 flex-1 flex-col overflow-hidden rounded-[28px]">
        {filters.owner_id && <input type="hidden" name="owner_id" value={filters.owner_id} />}
        <header className="flex flex-wrap items-center gap-2 border-b border-white/80 px-4 py-3">
          <h1 className="mr-auto text-base font-bold">განცხადებები{ownerName ? `: ${ownerName}` : ""} <span className="font-normal text-slate">(სულ: {total})</span></h1>
          <div className="w-36"><Choice name="flag" label="მოდერაცია" value={filters.flag} all="მოდერაცია: ყველა" options={[["removed_by_admin", "ადმინის წაშლილი"], ["owner_suspended", "შეჩერებული მომხმარებლის"]]} /></div>
          <div className="w-32"><Choice name="sort" label="დალაგება" value={filters.sort} options={Object.entries(sortLabels)} all={null} /></div>
          <Button type="submit" size="sm">გაფილტვრა</Button>
          <Link href={routes.adminListings} className={buttonClasses({ variant: "secondary", size: "sm" })}>გასუფთავება</Link>
          <a href={`${routes.adminListings}/export${registerQuery(filters, 1)}`} className={buttonClasses({ variant: "secondary", size: "sm" })}>Excel-ში ჩამოტვირთვა</a>
          <Link href={routes.admin} className={buttonClasses({ variant: "secondary", size: "sm" })}>ადმინის პანელი</Link>
        </header>

        {error && <div className="p-3"><FormMessage tone="error">რეესტრი ვერ ჩაიტვირთა. გადაამოწმე, გაშვებულია თუ არა supabase/migrations/0028_listing_numbers.sql Supabase-ში.</FormMessage></div>}

        <div className="min-h-0 flex-1 overflow-auto">
          <table className="w-full min-w-[1600px] border-separate border-spacing-0">
            <thead className="sticky top-0 z-10">
              <tr><th scope="col" className={headClass}><SelectAll key={rows.map((r) => r.id).join()} /></th>{headings.map((h) => <th key={h} scope="col" className={headClass}>{h}</th>)}</tr>
              <tr>
                <td className={filterClass} />
                <td className={`${filterClass} w-20`}><Input name="number" label="განცხადების ნომერი" value={filters.number} /></td>
                <td className={filterClass}><Input name="q" label="სათაური ან აღწერა" value={filters.q} placeholder="ძებნა…" /></td>
                <td className={filterClass}><Choice name="category" label="კატეგორია" value={filters.category} options={categories.map((c) => [c.slug, t.categories[c.slug]])} /></td>
                <td className={filterClass}><Input name="owner" label="სახელი, ელ-ფოსტა ან ტელეფონი" value={filters.owner} placeholder="სახელი, ფოსტა, ტელ." /></td>
                <td className={filterClass} />
                <td className={filterClass} />
                <td className={filterClass}><Choice name="type" label="ტიპი" value={filters.type} options={Object.entries(typeLabels)} /></td>
                <td className={filterClass}><Choice name="status" label="სტატუსი" value={filters.status} options={Object.entries(statusLabels)} /></td>
                <td className={filterClass}><Choice name="city" label="ქალაქი" value={filters.city} options={cities.map((c) => [c.slug, c.name])} /></td>
                <td className={filterClass}><Choice name="district" label="უბანი" value={filters.district} options={districts.map((d) => [d.slug, d.name])} /></td>
                <td className={filterClass}><Choice name="condition" label="მდგომარეობა" value={filters.condition} options={Object.entries(conditionLabels)} /></td>
                <td className={`${filterClass} w-24`}>
                  <Input name="min_price" label="ფასი -დან" type="number" value={filters.min_price} placeholder="-დან" />
                  <Input name="max_price" label="ფასი -მდე" type="number" value={filters.max_price} placeholder="-მდე" />
                </td>
                <td className={filterClass}><Choice name="photos" label="ფოტო" value={filters.photos} options={[["yes", "კი"], ["no", "არა"]]} /></td>
                <td className={filterClass} />
                <td className={`${filterClass} w-32`}>
                  <Input name="from" label="დამატებულია -დან" type="date" value={filters.from} />
                  <Input name="to" label="დამატებულია -მდე" type="date" value={filters.to} />
                </td>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.id} className="transition-colors hover:bg-white/70 has-[input:checked]:bg-[#9ae9e4]/40">
                  <td className={`${cellClass} text-center`}><SelectRow id={r.id} number={r.listing_no} /></td>
                  <td className={`${cellClass} text-right font-bold`}>{r.listing_no}</td>
                  <td className={cellClass}>
                    <Link href={routes.listing(r.id)} target="_blank" className="inline-block max-w-72 truncate align-bottom font-semibold hover:underline">{r.title}</Link>
                    <Link href={routes.editListing(r.id)} target="_blank" className="ml-2 text-saperavi underline">რედაქტირება</Link>
                  </td>
                  <td className={cellClass}>{t.categories[r.category_slug] ?? r.category_slug}</td>
                  <td className={cellClass}>
                    <Link href={routes.adminUser(r.owner_id)} target="_blank" className="font-semibold hover:underline">{r.owner_name}</Link>
                    {r.owner_suspended && <span className="ml-1 font-semibold text-danger">(შეჩერებული)</span>}
                  </td>
                  <td className={cellClass}>{r.owner_email ?? ""}</td>
                  <td className={cellClass}>{r.owner_phone ?? ""}</td>
                  <td className={cellClass}>{typeLabels[r.type] ?? r.type}</td>
                  <td className={cellClass}>{statusLabels[r.status] ?? r.status}{r.removed_by_admin ? " (ადმინი)" : ""}</td>
                  <td className={cellClass}>{formatLocation(r.city_slug)}</td>
                  <td className={cellClass}>{districts.find((d) => d.slug === r.district_slug)?.name ?? r.district_custom ?? ""}</td>
                  <td className={cellClass}>{r.condition ? conditionLabels[r.condition] ?? r.condition : ""}</td>
                  <td className={`${cellClass} text-right`}>{r.price_gel === null ? "" : formatGel(r.price_gel)}</td>
                  <td className={`${cellClass} text-right`}>{r.photo_count}</td>
                  <td className={`${cellClass} text-right`}>{r.views}</td>
                  <td className={cellClass}>{dateFmt.format(new Date(r.created_at))}</td>
                </tr>
              ))}
            </tbody>
          </table>
          {!error && rows.length === 0 && (
            <p className="sticky left-0 p-4 text-sm text-slate">
              განცხადება ვერ მოიძებნა.{page > 1 && <> <Link href={pageHref(1)} className="font-semibold text-ink underline">პირველ გვერდზე დაბრუნება</Link></>}
            </p>
          )}
        </div>
      </form>

      {pages > 1 && rows.length > 0 && (
        <nav className="flex items-center justify-center gap-3 border-t border-white/80 bg-white/50 px-3 py-2" aria-label="გვერდები">
          {page > 1 ? <Link href={pageHref(page - 1)} className={buttonClasses({ variant: "secondary", size: "sm" })}>წინა</Link> : null}
          <span className="text-slate">{page} / {pages}</span>
          {page < pages ? <Link href={pageHref(page + 1)} className={buttonClasses({ variant: "secondary", size: "sm" })}>შემდეგი</Link> : null}
        </nav>
      )}
    </Sheet>
  );
}
