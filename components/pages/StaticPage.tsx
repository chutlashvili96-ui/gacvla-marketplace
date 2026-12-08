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
      <article className="mt-8">
        <header className="max-w-3xl">
          <h1 className="type-display text-[2.4rem] text-ink sm:text-[3.4rem]">{title}</h1>
          {lead && <p className="mt-5 max-w-[60ch] text-[17px] leading-relaxed text-slate sm:text-[19px]">{lead}</p>}
        </header>
        <div className="mt-12 border-t border-line">
          {sections.map((s) => (
            <section key={s.heading} className="grid gap-3 border-b border-line py-8 md:grid-cols-[minmax(0,14rem)_minmax(0,1fr)] md:gap-12 md:py-10">
              <h2 className="type-heading text-[1.15rem] text-ink">{s.heading}</h2>
              <div className="max-w-[62ch] space-y-3 text-[15.5px] leading-relaxed text-ink-soft">{s.body}</div>
            </section>
          ))}
        </div>
        {children}
      </article>
    </Container>
  );
}
