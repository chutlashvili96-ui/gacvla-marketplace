"use client";

import { useRouter } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import clsx from "clsx";
import { hasInAppHistory } from "@/components/layout/NavigationTracker";

interface BackButtonProps {
  /** Where to go when there is no in-app history (link opened directly or in a new tab). */
  fallbackHref: string;
  label?: string;
  className?: string;
}

/**
 * "Back" that behaves like the browser back button when the visitor came from
 * another page of this site, and otherwise goes to a sensible parent page.
 * Rendered as a link, so it also works before JavaScript loads.
 */
export function BackButton({ fallbackHref, label = "უკან", className }: BackButtonProps) {
  const router = useRouter();
  return (
    <a
      href={fallbackHref}
      onClick={(event) => {
        if (event.metaKey || event.ctrlKey || event.shiftKey || event.button !== 0) return;
        event.preventDefault();
        if (hasInAppHistory()) router.back();
        else router.push(fallbackHref);
      }}
      className={clsx("inline-flex items-center gap-2 text-sm font-semibold text-slate hover:text-ink", className)}
    >
      <ArrowLeft className="size-4" aria-hidden="true" />
      {label}
    </a>
  );
}
