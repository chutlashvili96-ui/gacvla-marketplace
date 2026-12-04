import type { ReactNode } from "react";
import { BackButton } from "@/components/ui/BackButton";
import { Container } from "@/components/ui/Container";
import { routes } from "@/lib/routes";

export interface StaticSection { heading: string; body: ReactNode }

/** Readable text page (about, terms, privacy, help, safety). */
export function StaticPage({ title, lead, sections, children }: { title: string; lead?: string; sections: StaticSection[]; children?: ReactNode }) {
  return (
    <Container className="py-8 sm:py-12">
      <BackButton fallbackHref={routes.home} />
      <article className="mt-6 max-w-3xl">
        <h1 className="type-display text-3xl text-ink sm:text-4xl">{title}</h1>
        {lead && <p className="mt-4 text-[17px] leading-relaxed text-slate">{lead}</p>}
        <div className="mt-8 space-y-8">
          {sections.map((s) => (
            <section key={s.heading}>
              <h2 className="type-heading text-xl text-ink">{s.heading}</h2>
              <div className="mt-3 space-y-3 text-[15px] leading-relaxed text-ink-soft">{s.body}</div>
            </section>
          ))}
        </div>
        {children}
      </article>
    </Container>
  );
}
