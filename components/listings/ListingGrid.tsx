import clsx from "clsx";
import type { ReactNode } from "react";

/** Responsive grid: 2 → 3 → 4 → 5 columns. */
export function ListingGrid({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <div
      className={clsx(
        "grid grid-cols-2 gap-x-3 gap-y-7 sm:grid-cols-3 sm:gap-x-5 lg:grid-cols-4 xl:grid-cols-5",
        className,
      )}
    >
      {children}
    </div>
  );
}
