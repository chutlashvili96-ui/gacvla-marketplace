import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { NearMe } from "@/components/map/NearMe";
import { BackButton } from "@/components/ui/BackButton";
import { Container } from "@/components/ui/Container";
import { SearchResults, parseSearchQuery } from "@/components/search/SearchResults";
import { categories } from "@/lib/data/categories";
import { defaultLocale, getDictionary } from "@/lib/i18n";
import { getSiteDictionary } from "@/lib/i18n/site";
import { getPlatformSettings, isCategoryEnabled } from "@/lib/platform-settings";
import { routes } from "@/lib/routes";
import type { CategorySlug } from "@/lib/types";

const base = getDictionary(defaultLocale);
const isCategory = (s: string): s is CategorySlug => categories.some((c) => c.slug === s);

export function generateStaticParams() {
  return categories.map((c) => ({ slug: c.slug }));
}

export async function generateMetadata({ params }: PageProps<"/c/[slug]">): Promise<Metadata> {
  const { slug } = await params;
  if (!isCategory(slug)) return {};
  const name = base.categories[slug];
  return { title: name, description: `${name} — გაცვლისა და გაჩუქების განცხადებები საქართველოში.`, alternates: { canonical: `/c/${slug}` } };
}

export default function CategoryPage({ params, searchParams }: PageProps<"/c/[slug]">) {
  return (
    <Container className="py-8 sm:py-10">
      <BackButton fallbackHref={routes.home} />
      <Suspense fallback={<div className="min-h-[130svh]" aria-busy="true" />}>
        <CategoryContent params={params} searchParams={searchParams} />
      </Suspense>
    </Container>
  );
}

async function CategoryContent({ params, searchParams }: { params: PageProps<"/c/[slug]">["params"]; searchParams: PageProps<"/c/[slug]">["searchParams"] }) {
  const [{ slug }, query, settings] = await Promise.all([params, searchParams, getPlatformSettings()]);
  if (!isCategory(slug) || !isCategoryEnabled(settings, slug)) notFound();
  const t = getSiteDictionary(settings);
  return (
    <>
      <h1 className="type-display mt-5 text-3xl text-ink sm:text-4xl">{t.categories[slug]}</h1>
      <section aria-labelledby="near-title" className="mt-6 rounded-[28px] bg-paper p-4 shadow-soft ring-1 ring-line sm:p-5">
        <h2 id="near-title" className="type-heading text-[1.15rem] text-ink">{t.sections.nearby}</h2>
        <p className="mb-4 mt-1 text-[14px] text-slate">{t.sections.nearbyLead}</p>
        <NearMe compact category={slug} />
      </section>
      <div className="mt-6">
        <SearchResults t={t} params={await parseSearchQuery(query, slug)} basePath={routes.category(slug)} lockedCategory />
      </div>
    </>
  );
}
