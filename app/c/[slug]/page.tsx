import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ComingSoon } from "@/components/layout/ComingSoon";
import { categories } from "@/lib/data/categories";
import { defaultLocale, getDictionary } from "@/lib/i18n";
import { getPlatformSettings, isCategoryEnabled } from "@/lib/platform-settings";
import type { CategorySlug } from "@/lib/types";

const t = getDictionary(defaultLocale);
const isCategory = (s: string): s is CategorySlug => categories.some((c) => c.slug === s);

export function generateStaticParams() {
  return categories.map((c) => ({ slug: c.slug }));
}

export async function generateMetadata({ params }: PageProps<"/c/[slug]">): Promise<Metadata> {
  const { slug } = await params;
  return { title: isCategory(slug) ? t.categories[slug] : undefined };
}

export default async function CategoryPage({ params }: PageProps<"/c/[slug]">) {
  const { slug } = await params;
  if (!isCategory(slug) || !isCategoryEnabled(await getPlatformSettings(), slug)) notFound();
  return <ComingSoon title={t.categories[slug]} />;
}
