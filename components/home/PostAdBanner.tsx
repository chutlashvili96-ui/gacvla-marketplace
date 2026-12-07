import { Plus } from "lucide-react";
import { Container } from "@/components/ui/Container";
import { ButtonLink } from "@/components/ui/Button";
import { routes } from "@/lib/routes";
import type { Dictionary } from "@/lib/i18n";

export function PostAdBanner({ t }: { t: Dictionary }) {
  return (
    <section aria-labelledby="post-ad-title" className="py-10 sm:py-14">
      <Container>
        <div className="relative overflow-hidden rounded-[32px] bg-graphite px-6 py-10 text-white sm:px-10 sm:py-12 lg:px-14">
          <div aria-hidden="true" className="pointer-events-none absolute -right-24 -top-32 size-[420px] rounded-full bg-emerald/25 blur-3xl" />
          <div className="relative grid items-center gap-8 lg:grid-cols-[1fr_auto]">
            <div>
              <h2 id="post-ad-title" className="type-display max-w-[26ch] text-[1.9rem] sm:text-[2.3rem]">
                {t.cta.title}
              </h2>
              <p className="mt-3 max-w-[54ch] text-[15.5px] leading-relaxed text-white/70">{t.cta.body}</p>
            </div>
            <div className="flex flex-col items-start gap-2.5 lg:items-end">
              <ButtonLink href={routes.newListing} variant="inverse" size="lg" className="pl-5">
                <Plus className="size-5" strokeWidth={2.4} aria-hidden="true" />
                {t.cta.button}
              </ButtonLink>
              <p className="text-[13px] text-white/70">{t.cta.note}</p>
            </div>
          </div>
        </div>
      </Container>
    </section>
  );
}
