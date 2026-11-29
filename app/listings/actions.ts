"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { categories } from "@/lib/data/categories";
import { cities, getDistrict } from "@/lib/data/locations";
import { getCurrentUser } from "@/lib/auth/session";
import type { ListingType } from "@/lib/types";
import { routes } from "@/lib/routes";
import { createSupabaseServerClient } from "@/lib/supabase/server";

const listingTypes: ListingType[] = ["sell", "exchange", "free", "wanted"];
const conditions = ["new", "like-new", "used"] as const;
const uuidPattern = /^[0-9a-f]{8}-[0-9a-f-]{27}$/i;

export async function updateListing(formData: FormData) {
  const user = await getCurrentUser();
  if (!user) redirect(routes.loginThen(routes.account));

  const listingId = String(formData.get("listingId") ?? "");
  if (!uuidPattern.test(listingId)) redirect(`${routes.account}?listing=invalid`);
  const supabase = await createSupabaseServerClient();
  if (!supabase) redirect(`${routes.account}?listing=unavailable`);

  const { data: existing, error: lookupError } = await supabase
    .from("listings").select("owner_id").eq("id", listingId).maybeSingle();
  if (lookupError || !existing || (existing.owner_id !== user.id && user.role !== "admin")) {
    redirect(`${routes.account}?listing=unavailable`);
  }

  const type = String(formData.get("type") ?? "") as ListingType;
  const category = String(formData.get("category") ?? "");
  const title = String(formData.get("title") ?? "").trim();
  const description = String(formData.get("description") ?? "").trim();
  const citySlug = String(formData.get("city") ?? "");
  const districtSlug = String(formData.get("district") ?? "") || null;
  const condition = String(formData.get("condition") ?? "") || null;
  const exchangeFor = String(formData.get("exchangeFor") ?? "").trim() || null;
  const priceUnit = String(formData.get("priceUnit") ?? "item");
  const rawPrice = String(formData.get("price") ?? "").trim();
  const price = rawPrice ? Number(rawPrice) : null;
  const negotiable = formData.get("negotiable") === "on";

  if (!listingTypes.includes(type) || !categories.some((item) => item.slug === category)
    || title.length < 5 || title.length > 120 || description.length > 5000
    || !cities.some((city) => city.slug === citySlug)
    || (districtSlug && getDistrict(districtSlug)?.citySlug !== citySlug)
    || (condition && !conditions.includes(condition as typeof conditions[number]))
    || !["item", "hour", "visit"].includes(priceUnit)
    || (price !== null && (!Number.isSafeInteger(price) || price < 0))
    || (type === "sell" && (!price || price <= 0))
    || (type === "exchange" && !exchangeFor)) {
    redirect(`/listing/${listingId}/edit?error=invalid`);
  }

  const { error } = await supabase.from("listings").update({
    type,
    category_slug: category,
    title,
    description,
    price_gel: type === "free" ? null : price,
    price_unit: priceUnit,
    negotiable,
    exchange_for: type === "exchange" ? exchangeFor : null,
    condition,
    city_slug: citySlug,
    district_slug: districtSlug,
    updated_at: new Date().toISOString(),
  }).eq("id", listingId);

  if (error) {
    console.error("Listing update failed:", error.code);
    redirect(`/listing/${listingId}/edit?error=save`);
  }

  revalidatePath("/");
  revalidatePath("/account");
  revalidatePath(`/listing/${listingId}`);
  revalidatePath(routes.admin);
  revalidatePath(routes.adminUser(existing.owner_id));
  redirect(`/listing/${listingId}?updated=1`);
}
