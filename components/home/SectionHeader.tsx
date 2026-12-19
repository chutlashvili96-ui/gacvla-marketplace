import Link from "next/link";
import clsx from "clsx";
import { ArrowUpRight } from "lucide-react";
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
    <div className={clsx("mb-6 sm:mb-8", className)}>
      <div className="flex flex-col items-start gap-3 sm:flex-row sm:items-end sm:justify-between sm:gap-4">
        <h2 id={id} className="type-display min-w-0 text-[1.9rem] text-ink sm:text-[2.8rem]">
          {title}
        </h2>
        <div className="flex shrink-0 items-center gap-2">
          {actions}
          {href && linkLabel && (
            <Link
              href={href}
              className="inline-flex h-10 items-center gap-1 rounded-full bg-graphite px-4 text-[13.5px] font-semibold text-white transition-colors hover:bg-saperavi-deep"
            >
              {linkLabel}
              <ArrowUpRight className="size-4" aria-hidden="true" />
            </Link>
          )}
        </div>
      </div>
      {lead && <p className="mt-2 max-w-[60ch] text-[15px] text-slate">{lead}</p>}
    </div>
  );
}
