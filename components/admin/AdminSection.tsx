import type { ReactNode } from "react";

interface Props {
  id: string;
  title: string;
  children: ReactNode;
  /** Kept for call-site compatibility; the tile above the panel carries the icon and count. */
  icon?: ReactNode;
  count?: number | string;
  attention?: boolean;
  defaultOpen?: boolean;
  rgb?: string;
}

/** One panel of the admin page. AdminTiles shows exactly one panel at a time. */
export function AdminSection({ id, title, children }: Props) {
  return (
    <section id={id} aria-label={title} className="admin-panel surface scroll-mt-28 rounded-[28px] p-5 sm:p-7">
      <h2 className="mb-4 text-lg font-bold text-ink">{title}</h2>
      {children}
    </section>
  );
}
