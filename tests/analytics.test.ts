import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { sanitizeParams, sanitizePath, sanitizeQuery } from "@/lib/analytics/sanitize";

const ID = "3f2b8c1e-1234-4abc-9def-123456789012";

describe("sanitizing what goes to Google Analytics", () => {
  it("removes ids of people and conversations, keeps public listing ids", () => {
    expect(sanitizePath(`/u/${ID}`)).toBe("/u/:id");
    expect(sanitizePath(`/messages/${ID}`)).toBe("/messages/:id");
    expect(sanitizePath(`/admin/users/${ID}`)).toBe("/admin");
    expect(sanitizePath(`/listing/${ID}`)).toBe(`/listing/${ID}`);
    expect(sanitizePath("/someone@example.com")).toBe("/other");
  });
  it("keeps only allow-listed query parameters", () => {
    expect(sanitizeQuery("?email=a%40b.com&q=Giorgi&next=%2Faccount&token_hash=abc")).toBe("");
    expect(sanitizeQuery("?type=free&city=tbilisi&utm_source=fb&utm_term=599123456")).toBe("?type=free&city=tbilisi&utm_source=fb");
  });
  it("drops unknown or personal-looking event values", () => {
    expect(sanitizeParams({ email: "a@b.com", method: "a@b.com", city: "599 12 34 56", category: "phones", listing_id: ID, results_count: 3 }))
      .toEqual({ category: "phones", listing_id: ID, results_count: 3 });
  });
});

describe("consent and page views", () => {
  const store = new Map<string, string>();
  const scripts: { src?: string }[] = [];
  const location = { hostname: "example.test", origin: "https://example.test", pathname: "/", search: "" };
  let win: Record<string, unknown> & { dataLayer?: IArguments[] };
  const calls = () => (win.dataLayer ?? []).map((a) => Array.from(a));
  const events = (name: string) => calls().filter((c) => c[0] === "event" && c[1] === name);
  const visit = (pathname: string, search = "") => Object.assign(location, { pathname, search });

  beforeEach(() => {
    vi.resetModules();
    store.clear();
    scripts.length = 0;
    visit("/");
    win = { location, localStorage: { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => void store.set(k, v) }, addEventListener: () => {} };
    vi.stubGlobal("window", win);
    vi.stubGlobal("document", { referrer: "", cookie: "", createElement: () => ({}), head: { appendChild: (s: { src?: string }) => scripts.push(s) } });
  });
  afterEach(() => vi.unstubAllGlobals());

  it("loads and queues nothing before consent or after refusal", async () => {
    const ga = await import("@/lib/analytics/client");
    ga.trackPageView();
    ga.trackEvent("login", { method: "email" });
    ga.setConsent("denied");
    ga.trackPageView();
    expect(scripts).toHaveLength(0);
    expect(win.dataLayer).toBeUndefined();
  });

  it("loads the tag once and sends one page_view per page", async () => {
    const ga = await import("@/lib/analytics/client");
    ga.setConsent("granted");
    ga.trackPageView();
    ga.trackPageView();
    visit("/", "?chat=error");
    ga.trackPageView();
    visit("/search", "?q=bike");
    ga.trackPageView();
    visit("/search", "?q=desk");
    ga.trackPageView();
    expect(scripts).toHaveLength(1);
    expect(events("page_view")).toHaveLength(3);
    expect(JSON.stringify(calls())).not.toMatch(/bike|desk/);
    expect(calls().find((c) => c[0] === "config")?.[2]).toMatchObject({ send_page_view: false });
  });

  it("counts a listing once until the visitor leaves it", async () => {
    const ga = await import("@/lib/analytics/client");
    ga.setConsent("granted");
    visit(`/listing/${ID}`);
    ga.trackListingViewed({ listing_id: ID });
    ga.trackPageView();
    vi.useFakeTimers();
    vi.advanceTimersByTime(5000);
    ga.trackListingViewed({ listing_id: ID }); // re-mounted after a form redirect
    expect(events("listing_viewed")).toHaveLength(1);
    visit("/");
    ga.trackPageView();
    visit(`/listing/${ID}`);
    ga.trackListingViewed({ listing_id: ID });
    expect(events("listing_viewed")).toHaveLength(2);
    vi.useRealTimers();
  });

  it("stops sending after consent is withdrawn", async () => {
    const ga = await import("@/lib/analytics/client");
    ga.setConsent("granted");
    ga.trackEvent("login", { method: "email" });
    ga.setConsent("denied");
    ga.trackEvent("sign_up", { method: "email" });
    expect(events("login")).toHaveLength(1);
    expect(events("sign_up")).toHaveLength(0);
    expect(win["ga-disable-G-P4G5JT1B53"]).toBe(true);
  });
});
