"use client";

import { useEffect } from "react";
import { usePathname, useSearchParams } from "next/navigation";

/**
 * Counts in-app page views in this tab so BackButton knows whether "back"
 * stays on this site. (document.referrer does not change on client navigation.)
 */
let inAppViews = 0;
export const hasInAppHistory = () => inAppViews > 1;

export function NavigationTracker() {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  useEffect(() => {
    inAppViews += 1;
  }, [pathname, searchParams]);
  return null;
}
