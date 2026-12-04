"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { useRouter } from "next/navigation";

interface FavoritesState {
  isSaved: (id: string) => boolean;
  toggle: (id: string) => Promise<void>;
}

const FavoritesContext = createContext<FavoritesState | null>(null);

/**
 * Loads the visitor's saved listing ids once (client side, so cached pages stay cached)
 * and persists changes through /api/favorites. Signed-out visitors are sent to login.
 */
export function FavoritesProvider({ children }: { children: ReactNode }) {
  const [ids, setIds] = useState<Set<string>>(new Set());
  const [signedIn, setSignedIn] = useState(false);
  const router = useRouter();

  useEffect(() => {
    let cancelled = false;
    const load = () =>
      fetch("/api/favorites", { cache: "no-store" })
        .then((r) => (r.ok ? r.json() : null))
        .then((data: { signedIn: boolean; ids: string[] } | null) => {
          if (cancelled || !data) return;
          setSignedIn(data.signedIn);
          setIds(new Set(data.ids));
        })
        .catch(() => undefined);
    void load();
    // Pick up sign-in / sign-out done in another tab or after the login page.
    const onVisible = () => { if (document.visibilityState === "visible") void load(); };
    document.addEventListener("visibilitychange", onVisible);
    window.addEventListener("pageshow", onVisible);
    return () => { cancelled = true; document.removeEventListener("visibilitychange", onVisible); window.removeEventListener("pageshow", onVisible); };
  }, []);

  const toggle = useCallback(async (id: string) => {
    if (!signedIn) {
      const here = window.location.pathname + window.location.search;
      router.push(`/auth/login?next=${encodeURIComponent(here)}`);
      return;
    }
    const saved = !ids.has(id);
    const apply = (value: boolean) => setIds((prev) => { const next = new Set(prev); if (value) next.add(id); else next.delete(id); return next; });
    apply(saved);
    try {
      const response = await fetch("/api/favorites", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ listingId: id, saved }) });
      if (response.status === 401) router.push(`/auth/login?next=${encodeURIComponent(window.location.pathname)}`);
      if (!response.ok) apply(!saved);
    } catch {
      apply(!saved);
    }
  }, [ids, signedIn, router]);

  const value = useMemo(() => ({ isSaved: (id: string) => ids.has(id), toggle }), [ids, toggle]);
  return <FavoritesContext.Provider value={value}>{children}</FavoritesContext.Provider>;
}

export const useFavorites = () => useContext(FavoritesContext);
