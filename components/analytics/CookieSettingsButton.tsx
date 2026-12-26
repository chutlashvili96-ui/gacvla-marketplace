"use client";

import { GA_ID, reopenConsent } from "@/lib/analytics/client";

export function CookieSettingsButton({ label }: { label: string }) {
  if (!GA_ID) return null;
  return <button type="button" onClick={reopenConsent} className="text-left text-[14px] text-white/70 transition-colors hover:text-white">{label}</button>;
}
