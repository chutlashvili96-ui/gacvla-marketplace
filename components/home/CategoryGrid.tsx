import Link from "next/link";
import { Container } from "@/components/ui/Container";
import { categoryIcons } from "@/components/listings/category-icons";
import type { CategoryMeta } from "@/lib/data/categories";
import { routes } from "@/lib/routes";
import type { Dictionary } from "@/lib/i18n";
import { SectionHeader } from "./SectionHeader";

export function CategoryGrid({ t, categories }: { t: Dictionary; categories: CategoryMeta[] }) {
  return (
    <section aria-labelledby="categories-title" className="py-10 sm:py-14">
      <Container>
        <SectionHeader id="categories-title" title={t.sections.categories} lead={t.sections.categoriesLead} />
        <ul className="scrollbar-none -mx-4 grid auto-cols-[31%] grid-flow-col grid-rows-2 gap-x-2 gap-y-5 overflow-x-auto px-4 sm:mx-0 sm:grid-flow-row sm:grid-cols-6 sm:grid-rows-none xl:grid-cols-9 sm:gap-x-3 sm:overflow-visible sm:px-0">
          {categories.map((c) => {
            const Icon = categoryIcons[c.slug];
            return (
              <li key={c.slug}>
                <Link
                  href={routes.category(c.slug)}
                  className="group flex flex-col items-center gap-2.5 rounded-[12px] p-1 text-center"
                >
                  <span
                    className="grid aspect-square w-full max-w-[84px] place-items-center rounded-[18px] bg-mist text-ink-soft ring-1 ring-line transition-[transform,box-shadow,color,background-color] duration-200 group-hover:-translate-y-0.5 group-hover:bg-saperavi-tint group-hover:text-saperavi group-hover:shadow-soft"
                  >
                    <Icon className="size-[42%]" strokeWidth={1.6} aria-hidden="true" />
                  </span>
                  <span className="w-full text-[11.5px] font-medium leading-tight text-ink-soft group-hover:text-ink sm:text-[13px] xl:text-[13.5px]">
                    {t.categories[c.slug]}
                  </span>
                </Link>
              </li>
            );
          })}
        </ul>
      </Container>
    </section>
  );
}
