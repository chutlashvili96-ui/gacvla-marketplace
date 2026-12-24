"use client";

import { useEffect } from "react";

/** Marks the page for administrators so admin-only controls (e.g. pin buttons on cards) become visible. */
export function AdminFlag() {
  useEffect(() => {
    document.documentElement.dataset.admin = "1";
    return () => { delete document.documentElement.dataset.admin; };
  }, []);
  return null;
}
