import clsx from "clsx";
import type { ListingType } from "@/lib/types";

/** One colour per listing type, used everywhere the type appears. */
export const listingTypeStyles: Record<
  ListingType,
  { text: string; bg: string; dot: string }
> = {
  sell: { text: "text-sell", bg: "bg-sell-tint", dot: "bg-sell" },
  exchange: { text: "text-exchange", bg: "bg-exchange-tint", dot: "bg-exchange" },
  free: { text: "text-free", bg: "bg-free-tint", dot: "bg-free" },
  wanted: { text: "text-wanted", bg: "bg-wanted-tint", dot: "bg-wanted" },
};

interface ListingTypeBadgeProps {
  type: ListingType;
  label: string;
  variant?: "solid" | "overlay";
  className?: string;
}

export function ListingTypeBadge({
  type,
  label,
  variant = "solid",
  className,
}: ListingTypeBadgeProps) {
  const s = listingTypeStyles[type];
  return (
    <span
      className={clsx(
        "inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[12px] font-semibold leading-none",
        variant === "overlay"
          ? "bg-white/95 text-ink shadow-[0_1px_2px_rgb(28_34_48/0.12)] backdrop-blur"
          : [s.bg, s.text],
        className,
      )}
    >
      <span className={clsx("size-1.5 rounded-full", s.dot)} aria-hidden="true" />
      {label}
    </span>
  );
}
