import clsx from "clsx";
import type { ReactNode } from "react";

/** Responsive grid: 2 → 3 → 4 → 5 columns. */
export function ListingGrid({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <div
      className={clsx(
        "grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-5 lg:grid-cols-4",
        className,
      )}
    >
      {children}
    </div>
  );
}
