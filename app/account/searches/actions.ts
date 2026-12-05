"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth/session";
import { routes } from "@/lib/routes";
import { cities } from "@/lib/data/locations";
import { categories } from "@/lib/data/categories";
import { searchTokens } from "@/lib/search/tokens";
import { createSupabaseServerClient } from "@/lib/supabase/server";

const uuidPattern = /^[0-9a-f]{8}-[0-9a-f-]{27}$/i;
const types = ["sell", "exchange", "free", "wanted"];

function backTo(formData: FormData) {
  const v = String(formData.get("back") ?? "");
  return v.startsWith("/search") || v.startsWith("/c/") ? v.split("#")[0] : "/search";
}

export async function saveSearch(formData: FormData) {
  const back = backTo(formData);
  const sep = back.includes("?") ? "&" : "?";
  const user = await getCurrentUser();
  if (!user) redirect(routes.loginThen(back));
  const q = String(formData.get("q") ?? "").trim().slice(0, 80);
  const city = String(formData.get("city") ?? "");
  const category = String(formData.get("category") ?? "");
  const type = String(formData.get("type") ?? "");
  const row = {
    user_id: user.id,
    q,
    tokens: searchTokens(q).slice(0, 10),
    city: cities.some((c) => c.slug === city) ? city : "",
    category: categories.some((c) => c.slug === category) ? category : "",
    listing_type: types.includes(type) ? type : "",
  };
  if (!row.q && !row.city && !row.category && !row.listing_type) redirect(`${back}${sep}saved=empty`);
  const supabase = await createSupabaseServerClient();
  if (!supabase) redirect(`${back}${sep}saved=error`);
  const { error } = await supabase.from("saved_searches").insert(row);
  if (error) {
    const msg = error.code === "23505" ? "duplicate" : error.message?.includes("too_many") ? "limit" : "error";
    if (msg === "error") console.error("Saving search failed:", error.code);
    redirect(`${back}${sep}saved=${msg}`);
  }
  revalidatePath("/account/searches");
  redirect(`${back}${sep}saved=1`);
}

export async function deleteSavedSearch(formData: FormData) {
  const id = String(formData.get("id") ?? "");
  const user = await getCurrentUser();
  if (!user || !uuidPattern.test(id)) redirect("/account/searches");
  const supabase = await createSupabaseServerClient();
  if (supabase) await supabase.from("saved_searches").delete().eq("id", id).eq("user_id", user.id);
  revalidatePath("/account/searches");
  redirect("/account/searches");
}
