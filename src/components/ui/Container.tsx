import clsx from "clsx";
import type { ComponentPropsWithoutRef, ElementType } from "react";

type ContainerProps<T extends ElementType> = {
  as?: T;
} & ComponentPropsWithoutRef<T>;

/** Shared page gutter and max width (1280px content). */
export function Container<T extends ElementType = "div">({
  as,
  className,
  ...props
}: ContainerProps<T>) {
  const Tag = (as ?? "div") as ElementType;
  return (
    <Tag
      className={clsx("mx-auto w-full max-w-[1320px] px-4 sm:px-6 lg:px-8", className)}
      {...props}
    />
  );
}
