"use client";

import { useEffect } from "react";
import { trackListingViewed } from "@/lib/analytics/client";
import { useConsent } from "./useConsent";

/** listing_viewed, rendered only once the listing itself has loaded. */
export function ListingViewed({ listingId, listingType, category }: { listingId: string; listingType: string; category: string }) {
  const consent = useConsent();
  useEffect(() => {
    if (consent === "granted") trackListingViewed({ listing_id: listingId, listing_type: listingType, category });
  }, [consent, listingId, listingType, category]);
  return null;
}
