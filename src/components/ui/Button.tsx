import clsx from "clsx";
import Link from "next/link";
import type { ComponentPropsWithoutRef, ReactNode } from "react";

type Variant = "primary" | "secondary" | "ghost" | "inverse";
type Size = "sm" | "md" | "lg";

const base =
  "inline-flex items-center justify-center gap-2 whitespace-nowrap font-semibold transition-colors duration-150 disabled:pointer-events-none disabled:opacity-50";

const variants: Record<Variant, string> = {
  primary:
    "bg-saperavi text-white hover:bg-saperavi-deep active:bg-saperavi-deep",
  secondary:
    "bg-paper text-ink ring-1 ring-inset ring-line-strong hover:bg-mist",
  ghost: "text-ink-soft hover:bg-mist hover:text-ink",
  inverse: "bg-white text-saperavi-deep hover:bg-saperavi-tint",
};

const sizes: Record<Size, string> = {
  sm: "h-9 rounded-[var(--radius-control)] px-3 text-[13px]",
  md: "h-11 rounded-[var(--radius-control)] px-4 text-sm",
  lg: "h-13 rounded-[12px] px-6 text-[15px]",
};

interface CommonProps {
  variant?: Variant;
  size?: Size;
  className?: string;
  children: ReactNode;
}

export function buttonClasses({
  variant = "primary",
  size = "md",
  className,
}: Omit<CommonProps, "children">) {
  return clsx(base, variants[variant], sizes[size], className);
}

export function Button({
  variant,
  size,
  className,
  ...props
}: CommonProps & ComponentPropsWithoutRef<"button">) {
  return <button className={buttonClasses({ variant, size, className })} {...props} />;
}

export function ButtonLink({
  variant,
  size,
  className,
  href,
  ...props
}: CommonProps & { href: string } & Omit<ComponentPropsWithoutRef<"a">, "href">) {
  return (
    <Link href={href} className={buttonClasses({ variant, size, className })} {...props} />
  );
}
