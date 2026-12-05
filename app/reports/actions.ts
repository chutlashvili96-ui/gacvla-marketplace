"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth/session";
import { routes } from "@/lib/routes";
import { safeReturnTo } from "@/lib/safe-return";
import { createSupabaseServerClient } from "@/lib/supabase/server";

const uuidPattern = /^[0-9a-f]{8}-[0-9a-f-]{27}$/i;
const reasons = ["prohibited", "scam", "spam", "wrong_category", "offensive", "other"];

/** Report a listing or a user. Works from the listing page and from the public profile page. */
export async function reportContent(formData: FormData) {
  const listingId = String(formData.get("listingId") ?? "");
  const userId = String(formData.get("userId") ?? "");
  const reason = String(formData.get("reason") ?? "");
  const details = String(formData.get("details") ?? "").trim().slice(0, 1000);
  const fallback = listingId ? `/listing/${listingId}` : `/u/${userId}`;
  const returnTo = safeReturnTo(formData.get("returnTo"), fallback);
  const user = await getCurrentUser();
  if (!user) redirect(routes.loginThen(returnTo));
  const hasListing = uuidPattern.test(listingId);
  const hasUser = uuidPattern.test(userId);
  if (hasListing === hasUser || !reasons.includes(reason)) redirect(`${returnTo}?report=invalid`);
  const supabase = await createSupabaseServerClient();
  if (!supabase) redirect(`${returnTo}?report=error`);
  const { error } = await supabase.rpc("report_content", {
    p_listing_id: hasListing ? listingId : null,
    p_user_id: hasUser ? userId : null,
    p_reason: reason,
    p_details: details || null,
  });
  if (error) {
    console.error("Report failed:", error.code);
    const msg = error.message ?? "";
    redirect(`${returnTo}?report=${msg.includes("already_reported") ? "duplicate" : msg.includes("rate_limited") ? "limit" : "error"}`);
  }
  revalidatePath(returnTo);
  redirect(`${returnTo}?report=sent`);
}
