/** Filters of the admin listing register: URL ↔ admin_list_listings() (migration 0028). */
import type { CategorySlug } from "@/lib/types";

export const LISTING_PAGE_SIZE = 100;

export const typeLabels: Record<string, string> = { sell: "იყიდება", exchange: "იცვლება", free: "უფასოა", wanted: "ვეძებ" };
export const statusLabels: Record<string, string> = { draft: "შავი ვარიანტი", active: "აქტიური", reserved: "დაჯავშნილი", sold: "გაყიდული", expired: "ვადაგასული", removed: "წაშლილი" };
export const conditionLabels: Record<string, string> = { new: "ახალი", "like-new": "თითქმის ახალი", used: "მეორადი" };
export const sortLabels: Record<string, string> = { new: "ახალი ჯერ", old: "ძველი ჯერ", views: "ნახვებით", price_asc: "ფასი: ზრდადი", price_desc: "ფასი: კლებადი" };

export interface RegisterRow {
  id: string;
  listing_no: number;
  title: string;
  type: string;
  status: string;
  removed_by_admin: boolean;
  category_slug: CategorySlug;
  city_slug: string;
  district_slug: string | null;
  district_custom: string | null;
  condition: string | null;
  price_gel: number | null;
  views: number;
  photo_count: number;
  created_at: string;
  owner_id: string;
  owner_name: string;
  owner_email: string | null;
  owner_phone: string | null;
  owner_suspended: boolean;
  total_count: number;
}

const isDate = (v: string) => /^\d{4}-\d{2}-\d{2}$/.test(v) && new Date(`${v}T00:00:00Z`).toISOString().startsWith(v);
const isAmount = (v: string) => /^\d{1,9}$/.test(v);
const isSlug = (v: string) => /^[a-z-]{1,40}$/.test(v);
const oneOf = (...allowed: string[]) => (v: string) => allowed.includes(v);
const isText = (v: string) => v.length <= 80;

/** A value that fails its rule is dropped, so a hand-edited address can never break the database query. */
const rules = {
  number: (v: string) => /^\d{1,15}$/.test(v),
  q: isText,
  owner: isText,
  owner_id: (v: string) => /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(v),
  type: oneOf("sell", "exchange", "free", "wanted"),
  status: oneOf("draft", "active", "reserved", "sold", "expired", "removed"),
  category: isSlug,
  city: isSlug,
  district: isSlug,
  condition: oneOf("new", "like-new", "used"),
  min_price: isAmount,
  max_price: isAmount,
  from: (v: string) => isDate(v),
  to: (v: string) => isDate(v),
  photos: oneOf("yes", "no"),
  flag: oneOf("removed_by_admin", "owner_suspended"),
  sort: oneOf("new", "old", "views", "price_asc", "price_desc"),
} satisfies Record<string, (v: string) => boolean>;

export type RegisterFilters = Partial<Record<keyof typeof rules, string>>;

export function parseRegisterFilters(params: Record<string, string | string[] | undefined>): { filters: RegisterFilters; page: number } {
  const filters: RegisterFilters = {};
  for (const key of Object.keys(rules) as Array<keyof typeof rules>) {
    const raw = params[key];
    let value = typeof raw === "string" ? raw.trim() : "";
    // "№ 1024" and "#1024" are how people write a listing number.
    if (key === "number") value = value.replace(/^(№|#)\s*/, "");
    if (value && rules[key](value)) filters[key] = value;
  }
  const page = typeof params.page === "string" && /^\d{1,6}$/.test(params.page) ? Math.max(1, Number(params.page)) : 1;
  return { filters, page };
}

export function registerQuery(filters: RegisterFilters, page: number): string {
  const query = new URLSearchParams(filters as Record<string, string>);
  if (page > 1) query.set("page", String(page));
  const text = query.toString();
  return text ? `?${text}` : "";
}
