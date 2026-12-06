import { categories } from "@/lib/data/categories";
import { validCoords } from "@/lib/geo";
import { cities, getDistrict } from "@/lib/data/locations";
import type { CategorySlug, Condition, ListingType, PriceUnit } from "@/lib/types";

/** The subset of platform settings the form rules depend on (see lib/platform-settings.ts). */
export interface ListingRules {
  paymentsEnabled: boolean;
  enabledListingTypes: ListingType[];
  hiddenCategorySlugs: CategorySlug[];
}

export interface ListingInput {
  type: ListingType;
  category_slug: CategorySlug;
  title: string;
  description: string;
  price_gel: number | null;
  price_unit: PriceUnit;
  negotiable: boolean;
  exchange_for: string | null;
  condition: Condition | null;
  city_slug: string;
  district_slug: string | null;
  district_custom: string | null;
  lat: number | null;
  lng: number | null;
}

export type ListingFieldError =
  | "type" | "category" | "title" | "description" | "city" | "district"
  | "condition" | "priceUnit" | "price" | "exchangeFor" | "location";

const listingTypes: ListingType[] = ["sell", "exchange", "free", "wanted"];
const conditions: Condition[] = ["new", "like-new", "used"];
const priceUnits: PriceUnit[] = ["item", "hour", "visit"];

const text = (formData: FormData, key: string) => String(formData.get(key) ?? "").trim();

/**
 * Validates the create/edit listing form. Shared by both server actions so the
 * rules cannot drift apart. The database enforces the same rules (RLS, 0007).
 */
export function parseListingForm(formData: FormData, rules: ListingRules):
  { ok: true; value: ListingInput } | { ok: false; field: ListingFieldError } {
  const type = text(formData, "type") as ListingType;
  const category = text(formData, "category") as CategorySlug;
  const title = text(formData, "title");
  const description = text(formData, "description");
  const citySlug = text(formData, "city");
  const districtChoice = text(formData, "district");
  const customDistrict = text(formData, "districtCustom").replace(/\s+/g, " ");
  const districtSlug = districtChoice && districtChoice !== "other" ? districtChoice : null;
  const districtCustom = districtChoice === "other" && customDistrict ? customDistrict : null;
  const condition = (text(formData, "condition") || null) as Condition | null;
  const exchangeFor = text(formData, "exchangeFor") || null;
  const priceUnit = (text(formData, "priceUnit") || "item") as PriceUnit;
  const rawPrice = text(formData, "price");
  const price = rawPrice ? Number(rawPrice) : null;

  if (!listingTypes.includes(type) || !rules.enabledListingTypes.includes(type)) return { ok: false, field: "type" };
  if (!categories.some((c) => c.slug === category) || rules.hiddenCategorySlugs.includes(category)) return { ok: false, field: "category" };
  if (title.length < 5 || title.length > 120) return { ok: false, field: "title" };
  if (description.length > 5000) return { ok: false, field: "description" };
  if (!cities.some((city) => city.slug === citySlug)) return { ok: false, field: "city" };
  if (districtChoice === "other" && (customDistrict.length < 2 || customDistrict.length > 60)) return { ok: false, field: "district" };
  if (districtSlug && getDistrict(districtSlug)?.citySlug !== citySlug) return { ok: false, field: "district" };
  if (condition && !conditions.includes(condition)) return { ok: false, field: "condition" };
  if (!priceUnits.includes(priceUnit)) return { ok: false, field: "priceUnit" };
  if (exchangeFor && exchangeFor.length > 300) return { ok: false, field: "exchangeFor" };
  if (type === "exchange" && !exchangeFor) return { ok: false, field: "exchangeFor" };
  const rawLat = text(formData, "lat");
  const rawLng = text(formData, "lng");
  let lat: number | null = null;
  let lng: number | null = null;
  if (rawLat || rawLng) {
    lat = Number(rawLat);
    lng = Number(rawLng);
    if (!rawLat || !rawLng || !validCoords(lat, lng)) return { ok: false, field: "location" };
  }

  let priceGel: number | null = null;
  if (rules.paymentsEnabled && type !== "free") {
    if (price !== null && (!Number.isSafeInteger(price) || price < 0)) return { ok: false, field: "price" };
    if (type === "sell" && (!price || price <= 0)) return { ok: false, field: "price" };
    priceGel = price;
  }

  return {
    ok: true,
    value: {
      type,
      category_slug: category,
      title,
      description,
      price_gel: priceGel,
      price_unit: priceGel === null ? "item" : priceUnit,
      negotiable: priceGel !== null && formData.get("negotiable") === "on",
      exchange_for: type === "exchange" ? exchangeFor : null,
      condition,
      city_slug: citySlug,
      district_slug: districtSlug,
      district_custom: districtCustom,
      lat,
      lng,
    },
  };
}

/** Georgian message for a field error. */
export const listingFieldMessage: Record<ListingFieldError, string> = {
  type: "აირჩიე განცხადების ტიპი.",
  category: "აირჩიე კატეგორია.",
  title: "სათაური უნდა იყოს 5–120 სიმბოლო.",
  description: "აღწერა არ უნდა აღემატებოდეს 5000 სიმბოლოს.",
  city: "აირჩიე ქალაქი.",
  district: "უბანი: აირჩიე სიიდან ან ჩაწერე საკუთარი სახელი (2–60 სიმბოლო).",
  condition: "აირჩიე ნივთის მდგომარეობა.",
  priceUnit: "აირჩიე ფასის ერთეული.",
  price: "მიუთითე სწორი ფასი.",
  exchangeFor: "მიუთითე, რაში გინდა გაცვლა (300 სიმბოლომდე).",
  location: "რუკაზე მონიშნული ადგილი საქართველოს ფარგლებში უნდა იყოს.",
};
