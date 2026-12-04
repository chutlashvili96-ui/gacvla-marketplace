"use client";

import { useEffect } from "react";

/** Counts one view per browser session. Renders nothing. */
export function ViewCounter({ listingId }: { listingId: string }) {
  useEffect(() => {
    const key = `viewed:${listingId}`;
    try {
      if (sessionStorage.getItem(key)) return;
      sessionStorage.setItem(key, "1");
    } catch {
      // Storage blocked: count anyway, at most once per page load.
    }
    void fetch("/api/listing-view", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ listingId }),
      keepalive: true,
    }).catch(() => undefined);
  }, [listingId]);
  return null;
}
