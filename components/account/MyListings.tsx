import Link from "next/link";
import { ListingStatusControls } from "@/components/listings/ListingStatusControls";
import { routes } from "@/lib/routes";
import type { ListingStatus, ListingType } from "@/lib/types";

export interface MyListing {
  id: string;
  title: string;
  status: string;
  type: string;
  price_gel: number | null;
  removed_by_admin: boolean;
}

interface Group {
  key: string;
  title: string;
  hint?: string;
  /** Closed by default: nothing to do there. */
  collapsed?: boolean;
  match: (listing: MyListing) => boolean;
}

/** Order = what needs attention first. A listing falls into the first group that matches; the groups do not overlap. */
const groups: Group[] = [
  { key: "active", title: "აქტიური", match: (l) => l.status === "active" },
  { key: "reserved", title: "დაჯავშნილი", hint: "მიმდინარე გაცვლა ან მოთხოვნა; სტატუსს ვერ შეცვლი.", match: (l) => l.status === "reserved" },
  { key: "attention", title: "შავი ვარიანტი და ვადაგასული", hint: "საჯაროდ არ ჩანს. დაასრულე ან განაახლე.", match: (l) => l.status === "draft" || l.status === "expired" },
  { key: "done", title: "დასრულებული", hint: "გაყიდული, გაცვლილი ან გაჩუქებული.", collapsed: true, match: (l) => l.status === "sold" },
  { key: "removed-admin", title: "ადმინისტრატორმა წაშალა", hint: "კითხვის შემთხვევაში დაგვიკავშირდი.", collapsed: true, match: (l) => l.removed_by_admin },
];

function Row({ listing, showPrice }: { listing: MyListing; showPrice: boolean }) {
  const editable = ["draft", "active", "expired"].includes(listing.status) && !listing.removed_by_admin;
  return (
    <li className="rounded-xl bg-paper p-4 ring-1 ring-line">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <Link href={routes.listing(listing.id)} className="break-words font-semibold text-ink hover:underline">{listing.title}</Link>
          {showPrice && listing.price_gel ? <p className="mt-0.5 text-xs text-slate">{listing.price_gel} ₾</p> : null}
        </div>
        {editable && <Link href={routes.editListing(listing.id)} className="shrink-0 text-sm font-semibold text-saperavi underline">რედაქტირება</Link>}
      </div>
      <div className="mt-3">
        <ListingStatusControls compact listingId={listing.id} type={listing.type as ListingType} status={listing.status as ListingStatus} removedByAdmin={listing.removed_by_admin} returnTo={routes.account} />
      </div>
    </li>
  );
}

/** "My listings" on the account page, grouped by status instead of one long mixed list. */
export function MyListings({ listings, showPrice }: { listings: MyListing[]; showPrice: boolean }) {
  const taken = new Set<string>();
  const sections = groups.map((group) => {
    const items = listings.filter((l) => !taken.has(l.id) && group.match(l));
    items.forEach((l) => taken.add(l.id));
    return { group, items };
  }).filter((s) => s.items.length);

  return (
    <div className="mt-5 space-y-6">
      {sections.map(({ group, items }) => {
        const body = (
          <>
            {group.hint && <p className="mt-1 text-[13px] text-slate">{group.hint}</p>}
            <ul className="mt-3 space-y-3">{items.map((l) => <Row key={l.id} listing={l} showPrice={showPrice} />)}</ul>
          </>
        );
        const heading = <>{group.title} <span className="ml-1 rounded-full bg-cloud px-2 py-0.5 text-xs font-bold text-slate">{items.length}</span></>;
        return group.collapsed ? (
          <details key={group.key}>
            <summary className="cursor-pointer text-[15px] font-bold text-ink-soft">{heading}</summary>
            {body}
          </details>
        ) : (
          <section key={group.key} aria-label={group.title}>
            <h3 className="text-[15px] font-bold text-ink">{heading}</h3>
            {body}
          </section>
        );
      })}
    </div>
  );
}

