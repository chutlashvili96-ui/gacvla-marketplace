import Link from "next/link";
import type { Dictionary } from "@/lib/i18n";

/**
 * Brand mark: two opposing arcs with arrowheads — an item going one way,
 * another coming back. Reads as "exchange" at 24px and as a favicon.
 */
export function LogoMark({ className = "size-9" }: { className?: string }) {
  return (
    <svg viewBox="0 0 40 40" className={className} aria-hidden="true">
      <defs>
    <linearGradient id="gv-bg" x1="4" y1="2" x2="38" y2="40" gradientUnits="userSpaceOnUse">
      <stop offset="0" stopColor="#12b886"/>
      <stop offset="0.55" stopColor="#17b8c9"/>
      <stop offset="1" stopColor="#7c5cf0"/>
    </linearGradient>
    <radialGradient id="gv-gloss" cx="0.3" cy="0.1" r="0.8">
      <stop offset="0" stopColor="#fff" stopOpacity="0.55"/>
      <stop offset="1" stopColor="#fff" stopOpacity="0"/>
    </radialGradient>
  </defs>
  <rect width="40" height="40" rx="11" fill="url(#gv-bg)"/>
  <rect width="40" height="40" rx="11" fill="url(#gv-gloss)"/>
  <path d="M11.5 17.5a9 9 0 0 1 15.6-4.4" fill="none" stroke="#ffd93d" strokeWidth="3" strokeLinecap="round"/>
  <path d="M28.9 8.6l-.6 6.6-6.4-1.6z" fill="#ffd93d"/>
  <path d="M28.5 22.5a9 9 0 0 1-15.6 4.4" fill="none" stroke="#fff" strokeWidth="3" strokeLinecap="round"/>
  <path d="M11.1 31.4l.6-6.6 6.4 1.6z" fill="#fff"/>
    </svg>
  );
}

export function Logo({ t, compact = false, tone = "dark" }: { t: Dictionary; compact?: boolean; tone?: "dark" | "light" }) {
  return (
    <Link
      href="/"
      aria-label={t.brand.homeLabel}
      className="group flex shrink-0 items-center gap-2.5 rounded-lg"
    >
      <LogoMark />
      {!compact && (
        <span className={`type-heading py-1 text-[1.2rem] leading-[1.3] tracking-tight sm:text-[1.3rem] ${tone === "light" ? "text-white" : "bg-gradient-to-r from-[#067a58] via-[#0e9aa8] to-[#6d4fe0] bg-clip-text text-transparent"}`}>
          {t.brand.name}
        </span>
      )}
    </Link>
  );
}
