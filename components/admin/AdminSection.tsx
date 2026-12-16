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
  children: ReactNode;
}

/** A section that folds open when its header is clicked (native <details>: works without JavaScript). */
export function AdminSection({ id, title, icon, count, attention, defaultOpen, children }: Props) {
  return (
    <details id={id} open={defaultOpen} className="group scroll-mt-6 rounded-2xl bg-paper ring-1 ring-line open:shadow-sm">
      <summary className="flex cursor-pointer list-none items-center gap-3 rounded-2xl px-5 py-4 hover:bg-mist group-open:rounded-b-none [&::-webkit-details-marker]:hidden">
        <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-saperavi-tint text-saperavi" aria-hidden="true">{icon}</span>
        <h2 className="min-w-0 flex-1 truncate font-bold text-ink">{title}</h2>
        {count !== undefined && (
          <span className={`rounded-full px-2.5 py-1 text-xs font-bold ${attention ? "bg-danger-tint text-danger" : "bg-cloud text-slate"}`}>{count}</span>
        )}
        <ChevronDown className="size-5 shrink-0 text-muted transition-transform group-open:rotate-180" aria-hidden="true" />
      </summary>
      <div className="border-t border-line p-5">{children}</div>
    </details>
  );
}
