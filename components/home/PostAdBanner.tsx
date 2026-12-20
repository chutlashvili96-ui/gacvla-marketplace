import { Plus } from "lucide-react";
import { ButtonLink } from "@/components/ui/Button";
import { routes } from "@/lib/routes";
import type { Dictionary } from "@/lib/i18n";

export function PostAdBanner({ t }: { t: Dictionary }) {
  return (
    <section aria-labelledby="post-ad-title" className="px-3 py-10 sm:px-4 sm:py-14">
      <div className="mx-auto max-w-[1400px]">
        <div className="relative overflow-hidden rounded-[40px] bg-[#d9d2ff] px-6 py-12 text-ink sm:px-12 sm:py-16 lg:px-16">
          <div aria-hidden="true" className="pointer-events-none absolute -right-24 -top-32 size-[420px] rounded-full bg-white/60 blur-3xl" />
          <div className="relative grid items-center gap-8 lg:grid-cols-[1fr_auto]">
            <div>
              <h2 id="post-ad-title" className="type-display max-w-[26ch] text-[2.2rem] sm:text-[3.4rem]">
                {t.cta.title}
              </h2>
              <p className="mt-3 max-w-[54ch] text-[15.5px] leading-relaxed text-ink/70">{t.cta.body}</p>
            </div>
            <div className="flex flex-col items-start gap-2.5 lg:items-end">
              <ButtonLink href={routes.newListing} size="lg" className="pl-5">
                <Plus className="size-5" strokeWidth={2.4} aria-hidden="true" />
                {t.cta.button}
              </ButtonLink>
              <p className="text-[13px] text-ink/60">{t.cta.note}</p>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
