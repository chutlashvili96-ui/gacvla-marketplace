/**
 * Google Analytics 4 (gtag.js), browser side. Nothing is requested from Google and nothing
 * is queued until the visitor has accepted analytics ("basic" consent mode).
 */
import type { EventName, EventParams } from "./events";
import { sanitizeParams, sanitizePath, sanitizeQuery } from "./sanitize";

/** Public by design. Set NEXT_PUBLIC_GA_MEASUREMENT_ID to an empty value to switch analytics off. */
export const GA_ID = process.env.NEXT_PUBLIC_GA_MEASUREMENT_ID ?? "G-P4G5JT1B53";
const CONSENT_KEY = "gacvla-analytics-consent";

/** "unknown" = not asked yet; "server" = not readable yet (rendering on the server). */
export type Consent = "granted" | "denied" | "unknown" | "server";

declare global {
  interface Window {
    dataLayer?: unknown[];
    gtag?: (...args: unknown[]) => void;
    [key: `ga-disable-${string}`]: boolean | undefined;
  }
}

let memoryConsent: "granted" | "denied" | null = null; // when storage is blocked
let reopened = false;
const listeners = new Set<() => void>();
const notify = () => listeners.forEach((l) => l());

export function getConsent(): Consent {
  if (typeof window === "undefined") return "server";
  if (reopened) return "unknown";
  if (memoryConsent) return memoryConsent;
  try {
    const saved = window.localStorage.getItem(CONSENT_KEY);
    return saved === "granted" || saved === "denied" ? saved : "unknown";
  } catch {
    return "unknown";
  }
}

export function subscribeConsent(listener: () => void) {
  listeners.add(listener);
  window.addEventListener("storage", listener); // choice changed in another tab
  return () => { listeners.delete(listener); window.removeEventListener("storage", listener); };
}

/** Shows the banner again so the choice can be changed. */
export function reopenConsent() {
  reopened = true;
  notify();
}

export function setConsent(value: "granted" | "denied") {
  reopened = false;
  memoryConsent = value;
  try { window.localStorage.setItem(CONSENT_KEY, value); memoryConsent = null; } catch { /* keep in memory */ }
  if (value === "denied") revoke();
  notify();
}

function revoke() {
  window[`ga-disable-${GA_ID}`] = true;
  window.gtag?.("consent", "update", { analytics_storage: "denied" });
  const parts = window.location.hostname.split(".");
  const domains = ["", ...parts.map((_, i) => `; domain=.${parts.slice(i).join(".")}`)];
  for (const name of document.cookie.split(";").map((c) => c.split("=")[0].trim())) {
    if (name === "_ga" || name.startsWith("_ga_")) {
      for (const domain of domains) document.cookie = `${name}=; Max-Age=0; path=/${domain}`;
    }
  }
}

let previousLocation = "";
let currentLocation = "";

/** The address and title as Google may see them. The raw URL and document.title are never sent. */
function pageFields() {
  const path = sanitizePath(window.location.pathname);
  const location = `${window.location.origin}${path}${sanitizeQuery(window.location.search)}`;
  if (location !== currentLocation) {
    previousLocation = currentLocation || externalReferrer();
    currentLocation = location;
  }
  return { page_location: location, page_title: path, page_referrer: previousLocation };
}

function externalReferrer() {
  try {
    const origin = new URL(document.referrer).origin;
    return origin === window.location.origin ? "" : `${origin}/`;
  } catch {
    return "";
  }
}

let initialised = false;

/** Loads gtag.js once. Returns false when analytics may not run. */
function ensureGtag(): boolean {
  if (!GA_ID || getConsent() !== "granted") return false;
  const reenabled = window[`ga-disable-${GA_ID}`] === true;
  window[`ga-disable-${GA_ID}`] = false;
  if (initialised) {
    if (reenabled) window.gtag?.("consent", "update", { analytics_storage: "granted" });
    return true;
  }
  initialised = true;
  window.dataLayer = window.dataLayer ?? [];
  // gtag.js expects the `arguments` object itself, not an array.
  // eslint-disable-next-line prefer-rest-params
  window.gtag = function gtag() { window.dataLayer!.push(arguments); };
  window.gtag("consent", "default", {
    analytics_storage: "granted", ad_storage: "denied", ad_user_data: "denied", ad_personalization: "denied",
  });
  window.gtag("js", new Date());
  const page = pageFields();
  window.gtag("set", page);
  window.gtag("config", GA_ID, {
    ...page,
    send_page_view: false, // sent by trackPageView, once per navigation
    allow_google_signals: false,
    allow_ad_personalization_signals: false,
  });
  const script = document.createElement("script");
  script.id = "ga4-gtag";
  script.async = true;
  script.src = `https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(GA_ID)}`;
  document.head.appendChild(script);
  return true;
}

let lastPageKey = "";
let viewedPath = "";

/** Once per visit: a form that redirects back to the listing re-mounts it, which is not a new view. */
export function trackListingViewed(params: EventParams) {
  if (window.location.pathname === viewedPath || !ensureGtag()) return;
  viewedPath = window.location.pathname;
  trackEvent("listing_viewed", params);
}

/** One page_view per page. Notice parameters (?chat=error, ?saved=…) do not make a new page. */
export function trackPageView() {
  if (!ensureGtag()) { lastPageKey = ""; return; }
  const q = new URLSearchParams(window.location.search).get("q") ?? ""; // compared here, never sent
  const key = `${window.location.pathname}${sanitizeQuery(window.location.search)}|${q}`;
  if (key === lastPageKey) return;
  lastPageKey = key;
  if (window.location.pathname !== viewedPath) viewedPath = "";
  if (sanitizePath(window.location.pathname) === "/admin") return;
  const page = pageFields();
  window.gtag!("set", page);
  window.gtag!("event", "page_view", { ...page, send_to: GA_ID });
}

const recent = new Map<string, number>();

export function trackEvent(name: EventName, params: EventParams = {}) {
  if (!ensureGtag()) return;
  const clean = sanitizeParams(params);
  // Guards against the same event twice in a row (effects run twice in development).
  const key = `${name}:${JSON.stringify(clean)}`;
  const now = Date.now();
  if (now - (recent.get(key) ?? 0) < 1000) return;
  recent.set(key, now);
  window.gtag!("event", name, { ...clean, ...pageFields(), send_to: GA_ID });
}
