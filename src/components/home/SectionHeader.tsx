import Link from "next/link";
import clsx from "clsx";
import { ChevronRight } from "lucide-react";
import type { ReactNode } from "react";

interface SectionHeaderProps {
  id?: string;
  title: string;
  lead?: string;
  href?: string;
  linkLabel?: string;
  actions?: ReactNode;
  className?: string;
}

export function SectionHeader({ id, title, lead, href, linkLabel, actions, className }: SectionHeaderProps) {
  return (
    <div className={clsx("mb-5 sm:mb-6", className)}>
      <div className="flex items-baseline justify-between gap-4">
        <h2 id={id} className="type-heading min-w-0 text-[1.4rem] text-ink sm:text-[1.75rem]">
          {title}
        </h2>
        <div className="flex shrink-0 items-center gap-2">
          {actions}
          {href && linkLabel && (
            <Link
              href={href}
              className="-mr-2 inline-flex items-center gap-0.5 rounded-lg px-2 py-1.5 text-[13.5px] font-semibold text-ink-soft transition-colors hover:bg-mist hover:text-ink"
            >
              {linkLabel}
              <ChevronRight className="size-4" aria-hidden="true" />
            </Link>
          )}
        </div>
      </div>
      {lead && <p className="mt-1 max-w-[60ch] text-[14px] text-slate">{lead}</p>}
    </div>
  );
}
