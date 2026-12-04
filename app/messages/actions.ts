"use server";

import { revalidatePath } from "next/cache";
import { notFound, redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth/session";
import { safeReturnTo } from "@/lib/safe-return";
import { routes } from "@/lib/routes";
import { createSupabaseServerClient } from "@/lib/supabase/server";

const uuidPattern = /^[0-9a-f]{8}-[0-9a-f-]{27}$/i;

export async function startConversation(formData: FormData) {
  const user = await getCurrentUser();
  if (!user) redirect(routes.loginThen(routes.account));
  const listingId = String(formData.get("listingId") ?? "");
  const body = String(formData.get("body") ?? "").trim();
  if (!uuidPattern.test(listingId) || body.length < 1 || body.length > 4000) redirect("/account?message=invalid");
  const supabase = await createSupabaseServerClient();
  if (!supabase) redirect("/account?message=error");
  const { data, error } = await supabase.rpc("start_conversation", { p_listing_id: listingId, p_first_message: body });
  if (error || typeof data !== "string") {
    console.error("Conversation start failed:", error?.code);
    redirect("/account?message=error");
  }
  revalidatePath("/account");
  redirect(`/messages/${data}`);
}

export async function sendMessage(formData: FormData) {
  const user = await getCurrentUser();
  if (!user) redirect(routes.loginThen(routes.account));
  const conversationId = String(formData.get("conversationId") ?? "");
  const body = String(formData.get("body") ?? "").trim();
  if (!uuidPattern.test(conversationId) || body.length < 1 || body.length > 4000) notFound();
  const supabase = await createSupabaseServerClient();
  if (!supabase) redirect(`/messages/${conversationId}?error=setup`);
  const { error } = await supabase.from("messages").insert({ conversation_id: conversationId, sender_id: user.id, body });
  if (error) {
    console.error("Message send failed:", error.code);
    redirect(`/messages/${conversationId}?error=send`);
  }
  revalidatePath(`/messages/${conversationId}`);
  revalidatePath(routes.account);
  redirect(`/messages/${conversationId}`);
}

/** Chat box on the listing page: starts the conversation with the first message, or adds to it. Stays on the page. */
export async function sendChatMessage(formData: FormData) {
  const listingId = String(formData.get("listingId") ?? "");
  const conversationId = String(formData.get("conversationId") ?? "");
  const body = String(formData.get("body") ?? "").trim();
  const returnTo = safeReturnTo(formData.get("returnTo"), `/listing/${listingId}`);
  const user = await getCurrentUser();
  if (!user) redirect(routes.loginThen(returnTo));
  if (body.length < 1 || body.length > 4000) redirect(`${returnTo}?chat=invalid`);
  const supabase = await createSupabaseServerClient();
  if (!supabase) redirect(`${returnTo}?chat=error`);

  if (conversationId) {
    if (!uuidPattern.test(conversationId)) redirect(`${returnTo}?chat=error`);
    const { error } = await supabase.from("messages").insert({ conversation_id: conversationId, sender_id: user.id, body });
    if (error) {
      console.error("Message send failed:", error.code);
      redirect(`${returnTo}?chat=error`);
    }
  } else {
    if (!uuidPattern.test(listingId)) redirect(`${returnTo}?chat=error`);
    const { error } = await supabase.rpc("start_conversation", { p_listing_id: listingId, p_first_message: body });
    if (error) {
      console.error("Conversation start failed:", error.code);
      redirect(`${returnTo}?chat=error`);
    }
  }
  revalidatePath(returnTo);
  revalidatePath("/messages");
  redirect(returnTo);
}
