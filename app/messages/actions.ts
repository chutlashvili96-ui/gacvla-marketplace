"use server";

import { revalidatePath } from "next/cache";
import { notFound, redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth/session";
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
