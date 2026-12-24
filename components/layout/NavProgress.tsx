"use client";

import { useEffect, useState } from "react";
import { usePathname, useSearchParams } from "next/navigation";

/**
 * Thin progress bar at the top: starts the moment a link is tapped or a search form is sent
 * and ends when the new page's address arrives, so a slow connection never looks like a frozen page.
 */
export function NavProgress() {
  const pathname = usePathname();
  const search = useSearchParams().toString();
  const [active, setActive] = useState(false);
  const [key, setKey] = useState("");
  const here = `${pathname}?${search}`;

  // A new address means the navigation finished.
  if (key !== here) {
    setKey(here);
    if (active) setActive(false);
  }

  useEffect(() => {
    let timeout = 0;
    const start = () => {
      setActive(true);
      window.clearTimeout(timeout);
      timeout = window.setTimeout(() => setActive(false), 15000); // never stay stuck
    };
    const onClick = (e: MouseEvent) => {
      if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      const a = (e.target as Element | null)?.closest?.("a");
      if (!a || a.target === "_blank" || a.hasAttribute("download")) return;
      const url = new URL(a.href, window.location.href);
      if (url.origin !== window.location.origin) return;
      if (url.pathname === window.location.pathname && url.search === window.location.search) return; // same page or #anchor
      start();
    };
    const onSubmit = (e: SubmitEvent) => {
      const form = e.target as HTMLFormElement | null;
      if (form && (form.method || "get").toLowerCase() === "get") start();
    };
    // Capture phase: Next's own link handler calls preventDefault() first otherwise.
    document.addEventListener("click", onClick, true);
    document.addEventListener("submit", onSubmit, true);
    return () => {
      document.removeEventListener("click", onClick, true);
      document.removeEventListener("submit", onSubmit, true);
      window.clearTimeout(timeout);
    };
  }, []);

  return (
    <div aria-hidden="true" className={`pointer-events-none fixed inset-x-0 top-0 z-[2000] h-[3px] ${active ? "opacity-100" : "opacity-0 transition-opacity duration-300"}`}>
      <div className={`h-full bg-gradient-to-r from-[#18b886] via-[#9ae9e4] to-[#8b5cf6] ${active ? "nav-progress-run" : "w-0"}`} />
    </div>
  );
}
