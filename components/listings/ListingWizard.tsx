"use client";

import clsx from "clsx";
import { ArrowLeft, ArrowRight, Check } from "lucide-react";
import { useRef, useState, useSyncExternalStore, type KeyboardEvent, type MouseEvent, type ReactNode } from "react";
import { buttonClasses } from "@/components/ui/Button";

export interface WizardStep {
  title: string;
  lead: string;
  /** Short name in the progress bar. */
  short: string;
  node: ReactNode;
}

/**
 * Shows the form's parts one step at a time. Every step stays in the page (only hidden),
 * so all fields are submitted together. Before JavaScript loads, all steps are visible
 * one under another, so the form still works.
 */
export function ListingWizard({ steps, submitLabel, footnote }: { steps: WizardStep[]; submitLabel: string; footnote?: ReactNode }) {
  // false while the server renders and during hydration, true afterwards.
  const enhanced = useSyncExternalStore(() => () => {}, () => true, () => false);
  const [step, setStep] = useState(0);
  const rootRef = useRef<HTMLDivElement>(null);
  const panels = useRef<(HTMLDivElement | null)[]>([]);
  const stepChangedAt = useRef(0);
  const last = steps.length - 1;

  function valid(i: number) {
    const fields = panels.current[i]?.querySelectorAll<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>("input, select, textarea") ?? [];
    for (const f of Array.from(fields)) {
      if (!f.checkValidity()) { f.reportValidity(); return false; }
    }
    return true;
  }

  function go(to: number) {
    stepChangedAt.current = Date.now();
    setStep(to);
    requestAnimationFrame(() => {
      // Leaflet needs to re-measure its box after the step becomes visible.
      window.dispatchEvent(new Event("resize"));
      const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      rootRef.current?.scrollIntoView({ block: "start", behavior: reduce ? "auto" : "smooth" });
    });
  }

  function next() { if (valid(step)) go(Math.min(step + 1, last)); }

  function onKeyDown(e: KeyboardEvent<HTMLDivElement>) {
    if (!enhanced || e.key !== "Enter") return;
    const el = e.target as HTMLElement;
    if (el.tagName === "TEXTAREA" || el.tagName === "BUTTON") return;
    // Enter in a field moves on; it never publishes by accident.
    e.preventDefault();
    if (step < last) next();
  }

  function publish(e: MouseEvent<HTMLButtonElement>) {
    // A tap that moved us to this step must not also press "publish" (the buttons share a spot).
    if (Date.now() - stepChangedAt.current < 700) return;
    e.currentTarget.form?.requestSubmit();
  }

  return (
    <div ref={rootRef} onKeyDown={onKeyDown} className="scroll-mt-40 sm:col-span-2">
      {enhanced && (
        <ol className="mb-8 grid grid-cols-3 gap-2" aria-label="ნაბიჯები">
          {steps.map((s, i) => (
            <li key={s.short} aria-current={i === step ? "step" : undefined}>
              <div className={clsx("h-1.5 rounded-full transition-colors", i <= step ? "bg-saperavi" : "bg-line")} />
              <div className={clsx("mt-2 flex items-center gap-1.5 text-[13px] font-semibold", i === step ? "text-ink" : "text-muted")}>
                {i < step ? <Check className="size-3.5 text-saperavi" aria-hidden="true" /> : <span className="tabular-nums">{i + 1}</span>}
                <span className="truncate">{s.short}</span>
              </div>
            </li>
          ))}
        </ol>
      )}

      {steps.map((s, i) => (
        <div
          key={s.short}
          ref={(el) => { panels.current[i] = el; }}
          hidden={enhanced && i !== step}
          className={clsx(!enhanced && i > 0 && "mt-10 border-t border-line pt-8")}
        >
          <h2 className="type-heading text-xl text-ink sm:text-2xl">{s.title}</h2>
          <p className="mt-1.5 text-[14.5px] leading-relaxed text-slate">{s.lead}</p>
          <div className="mt-6 grid gap-5 sm:grid-cols-2">{s.node}</div>
        </div>
      ))}

      <div className="mt-8 flex flex-wrap items-center gap-3 border-t border-line pt-6">
        {enhanced && step > 0 && (
          <button type="button" onClick={() => go(step - 1)} className={buttonClasses({ variant: "secondary" })}>
            <ArrowLeft className="size-4" aria-hidden="true" /> უკან
          </button>
        )}
        {enhanced && step < last ? (
          <button key="next" type="button" onClick={next} className={clsx(buttonClasses({ variant: "primary" }), "ml-auto")}>
            შემდეგი <ArrowRight className="size-4" aria-hidden="true" />
          </button>
        ) : (
          <button key="publish" type={enhanced ? "button" : "submit"} onClick={enhanced ? publish : undefined} className={clsx(buttonClasses({ variant: "primary" }), "ml-auto")}>{submitLabel}</button>
        )}
      </div>
      {footnote && (!enhanced || step === last) && <div className="mt-4 text-[12.5px] text-muted">{footnote}</div>}
    </div>
  );
}
