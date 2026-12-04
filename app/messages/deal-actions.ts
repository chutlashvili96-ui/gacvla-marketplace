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
