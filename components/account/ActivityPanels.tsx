import Link from "next/link";
import type { ReactNode } from "react";
import { ArrowUpRight, Inbox, ShoppingBag, Wallet, Package, Pencil } from "lucide-react";
import { formatGel } from "@/lib/format";
import { completeOrder } from "@/app/account/actions";

export interface AccountActivity {
  listings?: Array<{ id: string; title: string; type: string; status: string; price_gel: number | null; city_slug: string; district_slug: string | null; created_at: string }>;
  messages: Array<{ id: string; listing_title: string; last_message: string | null; unread_count?: number }>;
  sales: Array<{ id: string; listing_title: string; amount_gel: number; refunded_gel?: number; status: string; created_at: string }>;
  purchases: Array<{ id: string; listing_title: string; amount_gel: number; refunded_gel?: number; status: string; created_at: string }>;
  sales_total_gel: number;
  purchases_total_gel: number;
  seller_received_gel: number;
}

const statusLabels: Record<string, string> = {
  pending_payment: "გადახდის მოლოდინში",
  paid: "გადახდილია",
  completed: "დასრულებულია",
  cancelled: "გაუქმებულია",
  refunded: "დაბრუნებულია",
  payment_failed: "გადახდა ვერ შესრულდა",
};

const listingTypeLabels: Record<string, string> = { sell: "იყიდება", exchange: "იცვლება", free: "უფასოა", wanted: "ვეძებ" };
const listingStatusLabels: Record<string, string> = { draft: "შავი ვარიანტი", active: "აქტიურია", reserved: "დაჯავშნილია", sold: "გაყიდულია", expired: "ვადა გაუვიდა", removed: "წაშლილია" };

function Panel({ title, icon, total, empty, children }: {
  title: string;
  icon: ReactNode;
  total?: number;
  empty: string;
  children: ReactNode;
}) {
  return (
    <section className="rounded-[var(--radius-card)] p-5 ring-1 ring-line sm:p-6">
      <header className="flex items-center justify-between gap-3">
        <h2 className="type-heading flex items-center gap-2 text-lg text-ink">{icon}{title}</h2>
        {total !== undefined && <p className="text-sm font-bold text-ink">{formatGel(total)}</p>}
      </header>
      {children || <p className="mt-4 text-sm text-slate">{empty}</p>}
    </section>
  );
}

export function AccountActivityPanels({ activity, unavailable, canConfirm = true, showListings = false, adminView = false }: { activity: AccountActivity | null; unavailable?: boolean; canConfirm?: boolean; showListings?: boolean; adminView?: boolean }) {
  const empty = unavailable ? "სერვერი ჯერ არ არის დაკავშირებული." : "ჯერ ჩანაწერები არ არის.";
  return (
    <div className="mt-6 grid gap-5 xl:grid-cols-3">
      {showListings && <Panel title="განცხადებები" icon={<Package className="size-5" aria-hidden="true" />} empty={empty}>
        {activity?.listings?.length ? <ul className="mt-4 divide-y divide-line">
          {activity.listings.map((listing) => <li key={listing.id} className="flex items-start justify-between gap-3 py-3 first:pt-0 last:pb-0">
            <div><Link href={`/listing/${listing.id}`} className="font-semibold text-ink hover:underline">{listing.title}</Link><p className="mt-1 text-xs text-slate">{listingTypeLabels[listing.type] ?? listing.type} · {listingStatusLabels[listing.status] ?? listing.status}</p>{adminView && <Link href={`/listing/${listing.id}/edit`} className="mt-2 inline-flex items-center gap-1 text-xs font-semibold text-saperavi underline"><Pencil className="size-3" aria-hidden="true" />რედაქტირება</Link>}</div>
            {listing.price_gel !== null && <span className="shrink-0 text-sm font-bold text-ink">{formatGel(listing.price_gel)}</span>}
          </li>)}
        </ul> : null}
      </Panel>}
      <Panel title="შეტყობინებები" icon={<Inbox className="size-5" aria-hidden="true" />} empty={empty}>
        {activity?.messages?.length ? <ul className="mt-4 divide-y divide-line">
          {activity.messages.map((message) => (
            <li key={message.id} className="py-3 first:pt-0 last:pb-0">
              {adminView ? <p className="font-semibold text-ink">{message.listing_title}</p> : <Link href={`/messages/${message.id}`} className="font-semibold text-ink hover:underline">{message.listing_title}</Link>}
              <p className="mt-1 line-clamp-2 text-sm text-slate">{message.last_message || "შეტყობინება ჯერ არ არის."}</p>
              {!!message.unread_count && <span className="mt-2 inline-flex rounded-full bg-saperavi-tint px-2 py-0.5 text-xs font-bold text-saperavi">წაუკითხავი: {message.unread_count}</span>}
            </li>
          ))}
        </ul> : null}
      </Panel>

      <Panel title="ჩემი გაყიდვები" icon={<Wallet className="size-5" aria-hidden="true" />} total={activity?.sales_total_gel ?? 0} empty={empty}>
        {activity?.sales?.length ? <ul className="mt-4 divide-y divide-line">
          {activity.sales.map((sale) => <li key={sale.id} className="flex items-start justify-between gap-3 py-3 first:pt-0 last:pb-0">
            <div><p className="font-semibold text-ink">{sale.listing_title}</p><p className="mt-1 text-xs text-slate">{statusLabels[sale.status] ?? sale.status}</p></div>
            <span className="shrink-0 text-sm font-bold text-ink">{formatGel(sale.amount_gel - (sale.refunded_gel ?? 0))}</span>
          </li>)}
        </ul> : null}
      </Panel>

      <Panel title="ჩარიცხული შემოსავალი" icon={<Wallet className="size-5" aria-hidden="true" />} total={activity?.seller_received_gel ?? 0} empty={empty}>
        <p className="mt-4 text-sm leading-relaxed text-slate">აქ აისახება მხოლოდ ბანკის მიერ დასრულებულად დადასტურებული გამყიდველის ჩარიცხვები.</p>
      </Panel>

      <Panel title="ჩემი შესყიდვები" icon={<ShoppingBag className="size-5" aria-hidden="true" />} total={activity?.purchases_total_gel ?? 0} empty={empty}>
        {activity?.purchases?.length ? <ul className="mt-4 divide-y divide-line">
          {activity.purchases.map((purchase) => <li key={purchase.id} className="flex items-start justify-between gap-3 py-3 first:pt-0 last:pb-0">
            <div><p className="font-semibold text-ink">{purchase.listing_title}</p><p className="mt-1 text-xs text-slate">{statusLabels[purchase.status] ?? purchase.status}</p>{canConfirm && purchase.status === "paid" && <form action={completeOrder} className="mt-2"><input type="hidden" name="orderId" value={purchase.id} /><button type="submit" className="text-xs font-semibold text-saperavi underline">მიღება დავადასტურე</button></form>}</div>
            <span className="shrink-0 text-sm font-bold text-ink">{formatGel(purchase.amount_gel - (purchase.refunded_gel ?? 0))}</span>
          </li>)}
        </ul> : null}
      </Panel>

      <p className="text-xs leading-relaxed text-muted xl:col-span-3">
        თანხების ისტორია ეფუძნება ბანკის დადასტურებულ გადახდას. {activity && <Link href="/help" className="inline-flex items-center gap-1 underline">დახმარება <ArrowUpRight className="size-3" /></Link>}
      </p>
    </div>
  );
}
