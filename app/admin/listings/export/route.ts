import { NextResponse, type NextRequest } from "next/server";
import { conditionLabels, parseRegisterFilters, statusLabels, typeLabels, type RegisterRow } from "@/lib/admin/listing-register";
import { buildXlsx, type Cell } from "@/lib/admin/xlsx";
import { getCurrentUser } from "@/lib/auth/session";
import { districts, formatLocation } from "@/lib/data/locations";
import { defaultLocale, getDictionary } from "@/lib/i18n";
import { logError } from "@/lib/log";
import { createSupabaseServerClient } from "@/lib/supabase/server";

const t = getDictionary(defaultLocale);
const dateFmt = new Intl.DateTimeFormat("sv-SE", { dateStyle: "short", timeStyle: "short", timeZone: "Asia/Tbilisi" });
/** admin_list_listings() returns at most this many rows per call. */
const BATCH = 200;
const MAX_ROWS = 20_000;

const columns: Array<[heading: string, width: number, value: (r: RegisterRow) => Cell]> = [
  ["№", 8, (r) => Number(r.listing_no)],
  ["განცხადება", 45, (r) => r.title],
  ["კატეგორია", 18, (r) => t.categories[r.category_slug] ?? r.category_slug],
  ["მომხმარებელი", 24, (r) => r.owner_name],
  ["ელ-ფოსტა", 28, (r) => r.owner_email],
  ["ტელეფონი", 18, (r) => r.owner_phone],
  ["შეჩერებული", 12, (r) => (r.owner_suspended ? "კი" : "")],
  ["ტიპი", 12, (r) => typeLabels[r.type] ?? r.type],
  ["სტატუსი", 18, (r) => `${statusLabels[r.status] ?? r.status}${r.removed_by_admin ? " (ადმინი)" : ""}`],
  ["ქალაქი", 14, (r) => formatLocation(r.city_slug)],
  ["უბანი", 16, (r) => districts.find((d) => d.slug === r.district_slug)?.name ?? r.district_custom],
  ["მდგომარეობა", 16, (r) => (r.condition ? conditionLabels[r.condition] ?? r.condition : "")],
  ["ფასი (₾)", 10, (r) => r.price_gel],
  ["ფოტო", 7, (r) => Number(r.photo_count)],
  ["ნახვა", 8, (r) => r.views],
  ["დაემატა", 17, (r) => dateFmt.format(new Date(r.created_at))],
];

/** The filtered register as an Excel file. admin_list_listings() itself refuses non-admins. */
export async function GET(request: NextRequest) {
  const user = await getCurrentUser();
  const supabase = await createSupabaseServerClient();
  if (!user || user.role !== "admin" || !supabase) return new NextResponse("Forbidden", { status: 403 });

  const { filters } = parseRegisterFilters(Object.fromEntries(request.nextUrl.searchParams));
  const rows: RegisterRow[] = [];
  while (rows.length < MAX_ROWS) {
    const { data, error } = await supabase.rpc("admin_list_listings", { p_filters: filters, p_limit: BATCH, p_offset: rows.length });
    if (error) {
      logError("Admin listing export failed", error);
      return new NextResponse("Export failed", { status: 500 });
    }
    const batch = (data ?? []) as RegisterRow[];
    rows.push(...batch);
    if (batch.length < BATCH) break;
  }

  const file = buildXlsx("განცხადებები", columns.map(([h]) => h), rows.map((r) => columns.map(([, , value]) => value(r))), columns.map(([, w]) => w));
  const today = dateFmt.format(new Date()).slice(0, 10);
  return new NextResponse(new Uint8Array(file), {
    headers: {
      "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "Content-Disposition": `attachment; filename="listings-${today}.xlsx"`,
      "Cache-Control": "private, no-store",
    },
  });
}
