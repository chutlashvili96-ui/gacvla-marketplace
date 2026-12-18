"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth/session";
import { logError } from "@/lib/log";
import { safeReturnTo } from "@/lib/safe-return";
import { routes } from "@/lib/routes";
import { createSupabaseServerClient } from "@/lib/supabase/server";

const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
type DealRpc = "propose_deal" | "accept_deal" | "cancel_deal" | "complete_deal";

async function runDeal(formData: FormData, fn: DealRpc) {
  const conversationId = String(formData.get("conversationId") ?? "");
  if (!uuid.test(conversationId)) redirect("/messages");
  const back = safeReturnTo(formData.get("returnTo"), `/messages/${conversationId}`);
  const user = await getCurrentUser();
  if (!user) redirect(routes.loginThen(back));
  const supabase = await createSupabaseServerClient();
  if (!supabase) redirect(`${back}?deal=error`);

  const args: Record<string, string | null> = { p_conversation_id: conversationId };
  if (fn === "propose_deal") {
    const offered = String(formData.get("offeredListingId") ?? "");
    args.p_offered_listing_id = uuid.test(offered) ? offered : null;
  }
  const { error } = await supabase.rpc(fn, args);
  if (error) {
    logError(`Deal action ${fn} failed`, error);
    redirect(`${back}?deal=${error.code === "22023" ? "unavailable" : "error"}`);
  }
  revalidatePath(back);
  revalidatePath(`/messages/${conversationId}`);
  revalidatePath("/messages");
  revalidatePath(routes.account);
  redirect(back);
}

export async function proposeDeal(formData: FormData) { await runDeal(formData, "propose_deal"); }
export async function acceptDeal(formData: FormData) { await runDeal(formData, "accept_deal"); }
export async function cancelDeal(formData: FormData) { await runDeal(formData, "cancel_deal"); }
export async function completeDeal(formData: FormData) { await runDeal(formData, "complete_deal"); }

export async function rateDeal(formData: FormData) {
  const conversationId = String(formData.get("conversationId") ?? "");
  const dealId = String(formData.get("dealId") ?? "");
  const stars = Number(formData.get("stars"));
  const comment = String(formData.get("comment") ?? "").trim().slice(0, 500);
  if (!uuid.test(conversationId) || !uuid.test(dealId)) redirect("/messages");
  const back = safeReturnTo(formData.get("returnTo"), `/messages/${conversationId}`);
  const user = await getCurrentUser();
  if (!user) redirect(routes.loginThen(back));
  if (!Number.isInteger(stars) || stars < 1 || stars > 5) redirect(`${back}?deal=error`);
  const supabase = await createSupabaseServerClient();
  if (!supabase) redirect(`${back}?deal=error`);
  const { error } = await supabase.rpc("rate_deal", { p_deal_id: dealId, p_stars: stars, p_comment: comment || null });
  if (error && !error.message?.includes("already_rated")) {
    logError("Rating failed", error);
    redirect(`${back}?deal=error`);
  }
  revalidatePath(back);
  redirect(back);
}

/**
 * Home page exchange block: opens a conversation on the chosen exchange listing and offers one of the
 * user's own listings in it (start_conversation + propose_deal). Errors return to the target listing,
 * whose page already explains `?deal=` and `?chat=` results.
 */
export async function proposeExchange(formData: FormData) {
  const targetId = String(formData.get("targetListingId") ?? "");
  const offeredId = String(formData.get("offeredListingId") ?? "");
  if (!uuid.test(targetId) || !uuid.test(offeredId)) redirect(routes.home);
  const back = routes.listing(targetId);
  const user = await getCurrentUser();
  if (!user) redirect(routes.loginThen(routes.home));
  const supabase = await createSupabaseServerClient();
  if (!supabase) redirect(`${back}?deal=error`);

  const { data: conversationId, error: startError } = await supabase.rpc("start_conversation", {
    p_listing_id: targetId,
    p_first_message: "გამარჯობა! გაცვლით დავინტერესდი.",
  });
  if (startError || typeof conversationId !== "string") {
    logError("Exchange from home: start_conversation failed", startError);
    const kind = startError?.message?.includes("rate_limited") ? "limit" : startError?.message?.includes("blocked") ? "blocked" : "error";
    redirect(`${back}?chat=${kind}`);
  }
  const { error: dealError } = await supabase.rpc("propose_deal", { p_conversation_id: conversationId, p_offered_listing_id: offeredId });
  if (dealError) {
    logError("Exchange from home: propose_deal failed", dealError);
    redirect(`/messages/${conversationId}?deal=${dealError.code === "22023" ? "unavailable" : "error"}`);
  }
  revalidatePath("/messages");
  revalidatePath(routes.account);
  redirect(`/messages/${conversationId}`);
}
