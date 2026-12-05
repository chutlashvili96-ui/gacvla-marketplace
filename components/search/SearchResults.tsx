import { Suspense } from "react";
import { SaveSearch } from "@/components/search/SaveSearch";
import Link from "next/link";
import { SearchX } from "lucide-react";
import { ListingCard } from "@/components/listings/ListingCard";
import { ListingGrid } from "@/components/listings/ListingGrid";
import { buttonClasses } from "@/components/ui/Button";
import { cities } from "@/lib/data/locations";
import { SEARCH_PAGE_SIZE, searchListings, type SearchParams } from "@/lib/data/listings";
import { listingNow } from "@/lib/data/sample-listings";
import type { Dictionary } from "@/lib/i18n";
import { getPlatformSettings, visibleCategories } from "@/lib/platform-settings";
import type { CategorySlug, ListingType } from "@/lib/types";

const inputClass = "h-10 w-full rounded-[var(--radius-control)] bg-paper px-3 text-sm text-ink outline-none ring-1 ring-line-strong focus:ring-2 focus:ring-ink";

const cityNames = new Set(cities.map((c) => c.slug));
const sorts = ["relevance", "new", "popular"] as const;

/** Reads the raw URL query into safe, typed search params. */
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
  const sort = sorts.find((s) => s === one("sort")) ?? (q ? "relevance" : "new");
  const page = Math.min(500, Math.max(1, parseInt(one("page"), 10) || 1));
  return { q, category, type, city, sort, page };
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

  return (
    <div>
      <form action={basePath} method="get" className="grid gap-3 rounded-2xl p-4 ring-1 ring-line sm:grid-cols-2 lg:grid-cols-6">
        <label className="sm:col-span-2 lg:col-span-2">
          <span className="sr-only">{t.search.queryLabel}</span>
          <input className={inputClass} type="search" name="q" defaultValue={params.q} placeholder={t.search.placeholder} maxLength={80} />
        </label>
        {!lockedCategory && (
          <label>
            <span className="sr-only">კატეგორია</span>
            <select className={inputClass} name="category" defaultValue={params.category ?? ""}>
              <option value="">ყველა კატეგორია</option>
              {categoryOptions.map(({ slug }) => <option key={slug} value={slug}>{t.categories[slug]}</option>)}
            </select>
          </label>
        )}
        <label>
          <span className="sr-only">{t.hero.typeFilterLabel}</span>
          <select className={inputClass} name="type" defaultValue={params.type ?? ""}>
            <option value="">{t.hero.anyType}</option>
            {settings.enabledListingTypes.map((type: ListingType) => <option key={type} value={type}>{t.listingTypes[type]}</option>)}
          </select>
        </label>
        <label>
          <span className="sr-only">{t.search.cityLabel}</span>
          <select className={inputClass} name="city" defaultValue={params.city ?? ""}>
            <option value="">{t.search.allGeorgia}</option>
            {cities.map((c) => <option key={c.slug} value={c.slug}>{c.name}</option>)}
          </select>
        </label>
        <label>
          <span className="sr-only">დალაგება</span>
          <select className={inputClass} name="sort" defaultValue={params.sort ?? "new"}>
            <option value="relevance">ყველაზე შესაბამისი</option>
            <option value="new">ახალი პირველი</option>
            <option value="popular">პოპულარული პირველი</option>
          </select>
        </label>
        <div className="flex gap-2 sm:col-span-2 lg:col-span-6">
          <button type="submit" className={buttonClasses({ variant: "primary" })}>{t.search.submit}</button>
          <Link href={basePath} className={buttonClasses({ variant: "secondary" })}>გასუფთავება</Link>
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
        <div className="mt-8 grid place-items-center rounded-2xl p-10 text-center ring-1 ring-line">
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
