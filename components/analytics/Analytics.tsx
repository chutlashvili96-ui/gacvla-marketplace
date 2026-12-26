"use client";

import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { useCallback, useEffect } from "react";
import { buttonClasses } from "@/components/ui/Button";
import { GA_ID, setConsent, trackEvent, trackPageView } from "@/lib/analytics/client";
import { FLASH_COOKIE, flashEvents, type FlashEvent } from "@/lib/analytics/events";
import { routes } from "@/lib/routes";
import { useConsent } from "./useConsent";

interface Labels { text: string; accept: string; reject: string; more: string; label: string }

/** Reads the "action succeeded" note from the server once. Without consent it is just thrown away. */
function consumeFlash() {
  const value = document.cookie.split("; ").find((c) => c.startsWith(`${FLASH_COOKIE}=`))?.slice(FLASH_COOKIE.length + 1);
  if (!value) return false;
  document.cookie = `${FLASH_COOKIE}=; Max-Age=0; path=/`;
  if (Object.hasOwn(flashEvents, value)) {
    const [name, params] = flashEvents[value as FlashEvent];
    trackEvent(name, params);
  }
  return true;
}

/** Page views, redirect-based events, contact links and the consent banner. Mounted once, in the root layout. */
export function Analytics({ labels }: { labels: Labels }) {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const consent = useConsent();

  useEffect(() => {
    if (consent === "server") return;
    trackPageView();
    consumeFlash();
  }, [pathname, searchParams, consent]);

  // A form can redirect back to the very same address (chat box), so also look for a moment after each submit.
  const watch = useCallback(() => {
    let left = 40;
    const timer = window.setInterval(() => { if (consumeFlash() || --left === 0) window.clearInterval(timer); }, 500);
  }, []);

  useEffect(() => {
    const onClick = (event: MouseEvent) => {
      const link = (event.target as Element | null)?.closest?.("[data-ga-contact]");
      if (link) trackEvent("contact_click", { method: link.getAttribute("data-ga-contact") ?? "", listing_id: link.getAttribute("data-ga-listing") ?? undefined });
    };
    document.addEventListener("submit", watch, true);
    document.addEventListener("click", onClick, true);
    document.addEventListener("auxclick", onClick, true); // middle-click opens the link too
    return () => {
      document.removeEventListener("submit", watch, true);
      document.removeEventListener("click", onClick, true);
      document.removeEventListener("auxclick", onClick, true);
    };
  }, [watch]);

  if (!GA_ID || consent !== "unknown") return null;
  return (
    <section aria-label={labels.label} className="fixed inset-x-3 bottom-24 z-[90] mx-auto max-w-xl rounded-[24px] bg-white p-5 shadow-2xl ring-1 ring-line lg:bottom-4">
      <p className="text-[14px] leading-relaxed text-ink">
        {labels.text}{" "}
        <Link href={routes.page("privacy")} className="font-semibold underline underline-offset-2">{labels.more}</Link>
      </p>
      <div className="mt-3 grid grid-cols-2 gap-2">
        <button type="button" onClick={() => setConsent("denied")} className={buttonClasses({ variant: "secondary" })}>{labels.reject}</button>
        <button type="button" onClick={() => setConsent("granted")} className={buttonClasses({ variant: "secondary" })}>{labels.accept}</button>
      </div>
    </section>
  );
}
