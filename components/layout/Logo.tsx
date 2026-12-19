import Link from "next/link";
import type { Dictionary } from "@/lib/i18n";

/**
 * Brand mark: two opposing arcs with arrowheads — an item going one way,
 * another coming back. Reads as "exchange" at 24px and as a favicon.
 */
export function LogoMark({ className = "size-9" }: { className?: string }) {
  return (
    <svg viewBox="0 0 40 40" className={className} aria-hidden="true">
      <rect width="40" height="40" rx="11" fill="var(--color-saperavi)" />
      <path
        d="M11.5 17.5a9 9 0 0 1 15.6-4.4"
        fill="none"
        stroke="#fff"
        strokeWidth="3"
        strokeLinecap="round"
      />
      <path d="M28.9 8.6l-.6 6.6-6.4-1.6z" fill="#fff" />
      <path
        d="M28.5 22.5a9 9 0 0 1-15.6 4.4"
        fill="none"
        stroke="#fff"
        strokeWidth="3"
        strokeLinecap="round"
        opacity="0.78"
      />
      <path d="M11.1 31.4l.6-6.6 6.4 1.6z" fill="#fff" opacity="0.78" />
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
        <span className={`type-heading text-[1.2rem] leading-none tracking-tight sm:text-[1.3rem] ${tone === "light" ? "text-white" : "text-ink"}`}>
          {t.brand.name}
        </span>
      )}
    </Link>
  );
}
