import type { Metadata } from "next";
import { Suspense } from "react";
import { ComingSoon } from "@/components/layout/ComingSoon";
import { RequireUser } from "@/components/auth/RequireUser";
import { routes } from "@/lib/routes";

export const metadata: Metadata = { title: "განცხადების დამატება" };

/** Signed-in users only. The feature itself is built in a later phase. */
export default function Page() {
  return (
    <Suspense fallback={<div className="min-h-[60vh]" />}>
      <RequireUser returnTo={routes.newListing}>
        <ComingSoon title="განცხადების დამატება" />
      </RequireUser>
    </Suspense>
  );
}
