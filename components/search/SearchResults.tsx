import { Suspense } from "react";
import { SearchTracked } from "@/components/analytics/SearchTracked";
import { FilterSheet } from "@/components/search/FilterSheet";
import { SaveSearch } from "@/components/search/SaveSearch";
import Link from "next/link";
import { Search, SearchX } from "lucide-react";
import { ListingCard } from "@/components/listings/ListingCard";
import { ListingGrid } from "@/components/listings/ListingGrid";
import { buttonClasses } from "@/components/ui/Button";
import { cities, districts, districtsOf } from "@/lib/data/locations";
import { SEARCH_PAGE_SIZE, searchListings, type SearchParams } from "@/lib/data/listings";
import { listingNow } from "@/lib/data/sample-listings";
import type { Dictionary } from "@/lib/i18n";
import { getPlatformSettings, visibleCategories } from "@/lib/platform-settings";
import type { CategorySlug, ListingType } from "@/lib/types";
import { Select } from "@/components/ui/Select";


const cityNames = new Set(cities.map((c) => c.slug));
const sorts = ["relevance", "new", "old", "popular", "price_asc", "price_desc"] as const;
const conditions = [["new", "ახალი"], ["like-new", "თითქმის ახალი"], ["used", "მეორადი"]] as const;
const sinces = [["day", "ბოლო 24 საათი"], ["week", "ბოლო 7 დღე"], ["month", "ბოლო 30 დღე"]] as const;
const price = (v: string) => (/^\d{1,7}$/.test(v) ? parseInt(v, 10) : undefined);

/** Reads the raw URL query into safe, typed search params. */
/** A pill-shaped select with its label inside; highlighted while a value is applied. */
function FilterSelect({ label, name, value, always, children }: { label: string; name: string; value?: string; always?: boolean; children: React.ReactNode }) {
  const active = !always && Boolean(value);
  return (
    <label className={`relative flex min-w-[9.5rem] shrink-0 flex-col rounded-2xl px-4 py-2 transition-colors ${active ? "bg-saperavi-tint ring-1 ring-saperavi/40" : "bg-mist ring-1 ring-transparent hover:ring-line-strong"} focus-within:ring-2 focus-within:ring-saperavi`}>
      <span className={`text-[11px] font-medium ${active ? "text-saperavi" : "text-muted"}`}>{label}</span>
      <Select name={name} defaultValue={value ?? ""} aria-label={label} className="h-6 w-full text-left text-[14px] font-semibold text-ink ring-0!" panelClassName="min-w-56">
        {children}
      </Select>
    </label>
  );
}

export async function parseSearchQuery(
  query: Record<string, string | string[] | undefined>,
  fixedCategory?: CategorySlug,
): Promise<SearchParams> {
  const settings = await getPlatformSettings();
  const one = (key: string) => (typeof query[key] === "string" ? (query[key] as string) : "");
  const category = fixedCategory ?? (visibleCategories(settings).find((c) => c.slug === one("category"))?.slug);
  const type = settings.enabledListingTypes.find((t) => t === one("type"));
  const city = cityNames.has(one("city")) ? one("city") : undefined;
  const q = one("q").slice(0, 80);
  const district = districts.some((d) => d.slug === one("district")) ? one("district") : undefined;
  const condition = conditions.find(([v]) => v === one("condition"))?.[0];
  const since = sinces.find(([v]) => v === one("since"))?.[0];
  // Prices are hidden while paid selling is off, so the price filter/sorts only exist when payments are on.
  const minPrice = settings.paymentsEnabled ? price(one("min")) : undefined;
  const maxPrice = settings.paymentsEnabled ? price(one("max")) : undefined;
  const sortOk = (s: string) => settings.paymentsEnabled || !s.startsWith("price");
  const sort = sorts.find((s) => s === one("sort") && sortOk(s)) ?? (q ? "relevance" : "new");
  const page = Math.min(500, Math.max(1, parseInt(one("page"), 10) || 1));
  return { q, category, type, city, district, condition, since, minPrice, maxPrice, sort, page };
}

interface SearchResultsProps {
  t: Dictionary;
  params: SearchParams;
  /** Path of the page that shows the results (filters submit back to it). */
  basePath: string;
  /** Category is fixed by the URL (category pages). */
  lockedCategory?: boolean;
  /** Result of a "save search" attempt (?saved=...). */
  savedStatus?: string;
}

function pageHref(basePath: string, params: SearchParams, page: number) {
  const search = new URLSearchParams();
  if (params.q) search.set("q", params.q);
  if (params.city) search.set("city", params.city);
  if (params.category && !basePath.startsWith("/c/")) search.set("category", params.category);
  if (params.type) search.set("type", params.type);
  if (params.district) search.set("district", params.district);
  if (params.condition) search.set("condition", params.condition);
  if (params.since) search.set("since", params.since);
  if (params.minPrice != null) search.set("min", String(params.minPrice));
  if (params.maxPrice != null) search.set("max", String(params.maxPrice));
  if (params.sort && params.sort !== (params.q ? "relevance" : "new")) search.set("sort", params.sort);
  if (page > 1) search.set("page", String(page));
  const qs = search.toString();
  return qs ? `${basePath}?${qs}` : basePath;
}

/** Filter bar + result grid + paging. Plain GET form, so it works without JavaScript. */
export async function SearchResults({ t, params, basePath, lockedCategory, savedStatus }: SearchResultsProps) {
  const settings = await getPlatformSettings();
  const result = await searchListings(params);
  const categoryOptions = visibleCategories(settings);
  const now = listingNow();
  const first = (result.page - 1) * SEARCH_PAGE_SIZE + 1;
  const activeFilters = [lockedCategory ? undefined : params.category, params.type, params.city, params.district, params.condition, params.since, params.minPrice, params.maxPrice].filter((v) => v !== undefined && v !== "").length;

  // A search is typed words or a chosen filter; only browsing a category or paging is not one.
  const isSearch = !result.failed && result.page === 1 && Boolean(params.q || activeFilters > 0);
  const signature = JSON.stringify([params.q, params.category, params.type, params.city, params.district, params.condition, params.since, params.minPrice, params.maxPrice]);

  return (
    <div>
      {isSearch && <SearchTracked signature={signature} hasQuery={Boolean(params.q)} resultsCount={result.total} type={params.type} category={params.category} city={params.city} />}
      <form action={basePath} method="get" className="space-y-4">
        <div className="flex items-center gap-2 rounded-full bg-paper p-1.5 pl-5 shadow-search ring-1 ring-line focus-within:ring-2 focus-within:ring-saperavi">
          <Search className="size-5 shrink-0 text-muted" aria-hidden="true" />
          <label className="min-w-0 flex-1">
            <span className="sr-only">{t.search.queryLabel}</span>
            <input className="h-11 w-full bg-transparent text-[15px] text-ink outline-none placeholder:text-muted" type="search" name="q" defaultValue={params.q} placeholder={t.search.placeholder} maxLength={80} />
          </label>
          <button type="submit" className={buttonClasses({ variant: "primary", className: "h-11 rounded-full px-6" })}>{t.search.submit}</button>
        </div>

        <FilterSheet activeCount={activeFilters} clearHref={basePath}>
          {!lockedCategory && (
            <FilterSelect label="კატეგორია" name="category" value={params.category}>
              <option value="">ყველა</option>
              {categoryOptions.map(({ slug }) => <option key={slug} value={slug}>{t.categories[slug]}</option>)}
            </FilterSelect>
          )}
          <FilterSelect label={t.hero.typeFilterLabel} name="type" value={params.type}>
            <option value="">{t.hero.anyType}</option>
            {settings.enabledListingTypes.map((type: ListingType) => <option key={type} value={type}>{t.listingTypes[type]}</option>)}
          </FilterSelect>
          <FilterSelect label={t.search.cityLabel} name="city" value={params.city}>
            <option value="">{t.search.allGeorgia}</option>
            {cities.map((c) => <option key={c.slug} value={c.slug}>{c.name}</option>)}
          </FilterSelect>
          <FilterSelect label="რაიონი" name="district" value={params.district}>
            <option value="">ყველა</option>
            {(params.city ? districtsOf(params.city) : districts).map((d) => <option key={d.slug} value={d.slug}>{d.name}</option>)}
          </FilterSelect>
          <FilterSelect label="მდგომარეობა" name="condition" value={params.condition}>
            <option value="">ნებისმიერი</option>
            {conditions.map(([v, n]) => <option key={v} value={v}>{n}</option>)}
          </FilterSelect>
          <FilterSelect label="გამოქვეყნდა" name="since" value={params.since}>
            <option value="">ნებისმიერ დროს</option>
            {sinces.map(([v, n]) => <option key={v} value={v}>{n}</option>)}
          </FilterSelect>
          {settings.paymentsEnabled && (
            <div className="flex items-center gap-2 rounded-[20px] surface-tint px-4 py-2">
              <span className="text-[11px] font-medium text-muted">ფასი ₾</span>
              <input className="w-16 bg-transparent text-[14px] font-medium text-ink outline-none placeholder:text-muted" type="number" name="min" min={0} inputMode="numeric" defaultValue={params.minPrice} placeholder="მინ" aria-label="მინიმალური ფასი" />
              <span className="text-muted" aria-hidden="true">–</span>
              <input className="w-16 bg-transparent text-[14px] font-medium text-ink outline-none placeholder:text-muted" type="number" name="max" min={0} inputMode="numeric" defaultValue={params.maxPrice} placeholder="მაქს" aria-label="მაქსიმალური ფასი" />
            </div>
          )}
          <FilterSelect label="დალაგება" name="sort" value={params.sort} always>
            <option value="relevance">ყველაზე შესაბამისი</option>
            <option value="new">ახალი პირველი</option>
            <option value="old">ძველი პირველი</option>
            <option value="popular">პოპულარული პირველი</option>
            {settings.paymentsEnabled && <option value="price_asc">ფასი: ზრდადობით</option>}
            {settings.paymentsEnabled && <option value="price_desc">ფასი: კლებადობით</option>}
          </FilterSelect>
        </FilterSheet>

        <div className="hidden items-center gap-4 sm:flex">
          <button type="submit" className={buttonClasses({ variant: "secondary", className: "rounded-full" })}>ფილტრების გამოყენება</button>
          <Link href={basePath} className="text-[14px] font-medium text-slate underline-offset-4 hover:text-ink hover:underline">გასუფთავება</Link>
        </div>
      </form>

      <Suspense fallback={null}><SaveSearch params={params} back={pageHref(basePath, params, 1)} status={savedStatus} /></Suspense>

      <p className="mt-5 text-sm text-slate" aria-live="polite">
        {result.total > 0 ? `ნაპოვნია ${result.total} განცხადება (${first}–${first + result.items.length - 1})` : "ვერაფერი ვიპოვეთ"}
      </p>

      {result.items.length > 0 ? (
        <ListingGrid className="mt-5">
          {result.items.map((listing) => <ListingCard key={listing.id} listing={listing} t={t} now={now} />)}
        </ListingGrid>
      ) : (
        <div className="mt-8 grid place-items-center rounded-[28px] p-10 text-center surface">
          <SearchX className="size-10 text-muted" aria-hidden="true" />
          <h2 className="mt-4 text-lg font-semibold text-ink">განცხადება ვერ მოიძებნა</h2>
          <p className="mt-2 max-w-md text-sm text-slate">სცადე სხვა სიტყვა, მოხსენი ფილტრები ან არჩიე „მთელი საქართველო“. შეგიძლია თვითონაც დაამატო განცხადება.</p>
          <Link href="/listings/new" className={`${buttonClasses({ variant: "primary" })} mt-5`}>განცხადების დამატება</Link>
        </div>
      )}

      {result.pages > 1 && (
        <nav className="mt-8 flex items-center justify-between gap-3" aria-label="გვერდები">
          {result.page > 1 ? <Link className={buttonClasses({ variant: "secondary" })} href={pageHref(basePath, params, result.page - 1)}>← წინა</Link> : <span />}
          <span className="text-sm text-slate">გვერდი {result.page} / {result.pages}</span>
          {result.page < result.pages ? <Link className={buttonClasses({ variant: "secondary" })} href={pageHref(basePath, params, result.page + 1)}>შემდეგი →</Link> : <span />}
        </nav>
      )}
    </div>
  );
}
