import type { ReactNode } from "react";
import { ChevronDown } from "lucide-react";

interface Props {
  id: string;
  title: string;
  icon: ReactNode;
  /** Shown as a badge next to the title. */
  count?: number | string;
  /** The badge turns red: something is waiting for the admin. */
  attention?: boolean;
  defaultOpen?: boolean;
  /** "r g b" colour of the icon chip. */
  rgb?: string;
  children: ReactNode;
}

/** A section that folds open when its header is clicked (native <details>: works without JavaScript). */
export function AdminSection({ id, title, icon, count, attention, defaultOpen, rgb = "154 233 228", children }: Props) {
  return (
    <details id={id} open={defaultOpen} className="surface group scroll-mt-28 rounded-[28px]">
      <summary className="flex cursor-pointer list-none items-center gap-3 rounded-[28px] px-5 py-4 transition-colors hover:bg-white/50 group-open:rounded-b-none [&::-webkit-details-marker]:hidden">
        <span className="grid size-9 shrink-0 place-items-center rounded-2xl text-ink shadow-soft" style={{ background: `linear-gradient(135deg, rgb(${rgb}), rgb(${rgb} / 0.55))` }} aria-hidden="true">{icon}</span>
        <h2 className="min-w-0 flex-1 truncate font-bold text-ink">{title}</h2>
        {count !== undefined && (
          <span className={`rounded-full px-2.5 py-1 text-xs font-bold ${attention ? "bg-danger-tint text-danger" : "bg-cloud text-slate"}`}>{count}</span>
        )}
        <ChevronDown className="size-5 shrink-0 text-muted transition-transform group-open:rotate-180" aria-hidden="true" />
      </summary>
      <div className="border-t border-white/70 p-5 sm:p-6">{children}</div>
    </details>
  );
}
