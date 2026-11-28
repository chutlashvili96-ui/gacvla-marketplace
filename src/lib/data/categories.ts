import type { CategorySlug } from "@/lib/types";

export interface CategoryMeta {
  slug: CategorySlug;
  /**
   * Soft background tone for illustrated image placeholders and category
   * tiles. Kept in data so a category always reads with the same colour.
   */
  tone: string;
  /** Darker companion for the line illustration on top of `tone`. */
  ink: string;
}

/** Display order on the homepage and in navigation. */
export const categories: CategoryMeta[] = [
  { slug: "electronics", tone: "#E8EEF7", ink: "#3D5A86" },
  { slug: "phones", tone: "#ECE9F6", ink: "#55489A" },
  { slug: "computers", tone: "#E6F0F2", ink: "#2F6973" },
  { slug: "furniture", tone: "#F3ECE4", ink: "#7A5534" },
  { slug: "home-garden", tone: "#E8F1E6", ink: "#3F6B3A" },
  { slug: "clothing", tone: "#F5E9EC", ink: "#8E3A52" },
  { slug: "shoes", tone: "#EFEBE6", ink: "#5E5246" },
  { slug: "sports", tone: "#E5F0EE", ink: "#2C6E62" },
  { slug: "gaming", tone: "#EAE8F4", ink: "#4A4391" },
  { slug: "baby-kids", tone: "#FAF0E2", ink: "#946022" },
  { slug: "pets", tone: "#F2EDE3", ink: "#74603A" },
  { slug: "tools", tone: "#ECEEF1", ink: "#4B5565" },
  { slug: "books", tone: "#F4ECE6", ink: "#7D4B33" },
  { slug: "music", tone: "#F3E8EF", ink: "#86406E" },
  { slug: "services", tone: "#E7EEF5", ink: "#345C82" },
  { slug: "free", tone: "#E4F2EC", ink: "#1D6B4E" },
  { slug: "other", tone: "#EFEFF1", ink: "#585E6B" },
];

export const categoryBySlug = Object.fromEntries(
  categories.map((c) => [c.slug, c]),
) as Record<CategorySlug, CategoryMeta>;
