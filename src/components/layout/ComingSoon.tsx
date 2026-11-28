import { Container } from "@/components/ui/Container";
import { ButtonLink } from "@/components/ui/Button";
import { LogoMark } from "./Logo";
import { routes } from "@/lib/routes";
import { defaultLocale, getDictionary } from "@/lib/i18n";

/**
 * Honest placeholder for routes that exist in the navigation but are built
 * in later phases (auth, posting, search results, static pages).
 */
export function ComingSoon({ title, body }: { title?: string; body?: string }) {
  const t = getDictionary(defaultLocale);
  return (
    <Container className="grid min-h-[60vh] place-items-center py-16">
      <div className="max-w-md text-center">
        <LogoMark className="mx-auto size-12" />
        <h1 className="type-heading mt-6 text-[1.9rem] text-ink">{title ?? t.comingSoon.title}</h1>
        <p className="mt-3 text-[15px] leading-relaxed text-slate">{body ?? t.comingSoon.body}</p>
        <ButtonLink href={routes.home} variant="secondary" className="mt-8">
          {t.comingSoon.back}
        </ButtonLink>
      </div>
    </Container>
  );
}
