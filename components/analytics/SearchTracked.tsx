"use client";

import { useEffect } from "react";
import { trackEvent } from "@/lib/analytics/client";
import { useConsent } from "./useConsent";

let lastSearch = "";

interface Props {
  /** Identifies this search in memory only (it may contain the typed words). Never sent. */
  signature: string;
  hasQuery: boolean;
  resultsCount: number;
  type?: string;
  category?: string;
  city?: string;
}

/** search, after results have loaded. Paging and re-sorting the same search do not count again. */
export function SearchTracked({ signature, hasQuery, resultsCount, type, category, city }: Props) {
  const consent = useConsent();
  useEffect(() => {
    if (consent !== "granted" || signature === lastSearch) return;
    lastSearch = signature;
    trackEvent("search", { has_query: hasQuery, results_count: resultsCount, listing_type: type, category, city });
  }, [consent, signature, hasQuery, resultsCount, type, category, city]);
  return null;
}
