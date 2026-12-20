import { Check } from "lucide-react";
import type { ReactNode } from "react";
import { Container } from "@/components/ui/Container";
import { LogoMark } from "@/components/layout/Logo";
import type { Dictionary } from "@/lib/i18n";

interface AuthShellProps {
  t: Dictionary;
  title: string;
  lead?: string;
  children: ReactNode;
  footer?: ReactNode;
}

/** Shared layout for sign-in, registration and password pages. */
export function AuthShell({ t, title, lead, children, footer }: AuthShellProps) {
  return (
    <Container className="grid gap-10 py-10 sm:py-14 lg:grid-cols-[minmax(0,1fr)_minmax(0,0.85fr)] lg:items-start lg:gap-16 lg:py-16">
      <div className="surface mx-auto w-full max-w-[480px] rounded-[32px] p-6 sm:p-9 lg:mx-0 lg:justify-self-end">
        <h1 className="type-display text-[2.3rem] text-ink sm:text-[2.7rem]">{title}</h1>
        {lead && <p className="mt-3 text-[15px] leading-relaxed text-slate">{lead}</p>}
        <div className="mt-7">{children}</div>
        {footer && <div className="mt-6 border-t border-line pt-5 text-center text-[14px] text-slate">{footer}</div>}
      </div>

      <aside className="relative hidden overflow-hidden rounded-[36px] bg-[linear-gradient(150deg,#9ae9e4,#f3d54e_55%,#d9d2ff)] p-10 text-ink shadow-lift lg:block">
        <LogoMark className="pointer-events-none absolute -bottom-16 -right-16 size-[300px] opacity-[0.18]" />
        <LogoMark className="relative size-12" />
        <p className="type-display relative mt-8 max-w-[14ch] text-[2.2rem]">{t.brand.tagline.join(", ")}</p>
        <ul className="relative mt-8 space-y-3">
          {t.auth.sidePoints.map((point) => (
            <li key={point} className="flex items-center gap-3 text-[15px] text-ink/85">
              <span className="grid size-6 place-items-center rounded-full bg-white/60">
                <Check className="size-3.5" strokeWidth={3} aria-hidden="true" />
              </span>
              {point}
            </li>
          ))}
        </ul>
      </aside>
    </Container>
  );
}

export function FormSkeleton({ rows = 2 }: { rows?: number }) {
  return (
    <div className="space-y-4" aria-hidden="true">
      {Array.from({ length: rows }, (_, i) => (
        <div key={i}>
          <div className="mb-1.5 h-4 w-24 rounded bg-cloud" />
          <div className="h-12 rounded-[var(--radius-control)] bg-mist ring-1 ring-inset ring-line" />
        </div>
      ))}
      <div className="h-12 rounded-[var(--radius-control)] bg-saperavi/30" />
    </div>
  );
}
