"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth/session";
import { logError } from "@/lib/log";
import { routes } from "@/lib/routes";
import { createSupabaseServerClient } from "@/lib/supabase/server";

const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const back = (result: string) => `${routes.admin}?ai=${result}`;
const clean = (v: FormDataEntryValue | null, max: number) => String(v ?? "").replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/g, " ").trim().slice(0, max);

async function adminClient() {
  const user = await getCurrentUser();
  if (!user) redirect(routes.loginThen(routes.admin));
  if (user.role !== "admin") redirect(routes.account);
  const supabase = await createSupabaseServerClient();
  if (!supabase) redirect(back("error"));
  return supabase;
}

/** Saves a new or changed answer for the help chat. The database functions re-check that the caller is an admin. */
export async function saveAiKnowledge(formData: FormData) {
  const supabase = await adminClient();
  const id = clean(formData.get("id"), 40);
  const fromQuestion = clean(formData.get("fromQuestion"), 40);
  const question = clean(formData.get("question"), 300);
  const answer = clean(formData.get("answer"), 1200);
  if (question.length < 3 || answer.length < 3) redirect(back("invalid"));
  const { error } = await supabase.rpc("admin_save_ai_knowledge", {
    p_id: uuidPattern.test(id) ? id : null,
    p_question: question,
    p_answer: answer,
    p_active: formData.get("activeSent") ? formData.get("active") === "on" : true,
    p_from_question: uuidPattern.test(fromQuestion) ? fromQuestion : null,
  });
  if (error) {
    logError("AI knowledge save failed", error);
    redirect(back("error"));
  }
  revalidatePath(routes.admin);
  redirect(back("saved"));
}

export async function deleteAiKnowledge(formData: FormData) {
  const supabase = await adminClient();
  const id = clean(formData.get("id"), 40);
  if (!uuidPattern.test(id)) redirect(back("invalid"));
  const { error } = await supabase.rpc("admin_delete_ai_knowledge", { p_id: id });
  if (error) {
    logError("AI knowledge delete failed", error);
    redirect(back("error"));
  }
  revalidatePath(routes.admin);
  redirect(back("deleted"));
}

export async function ignoreAiQuestion(formData: FormData) {
  const supabase = await adminClient();
  const id = clean(formData.get("id"), 40);
  if (!uuidPattern.test(id)) redirect(back("invalid"));
  const { error } = await supabase.rpc("admin_ignore_ai_question", { p_id: id });
  if (error) {
    logError("AI question ignore failed", error);
    redirect(back("error"));
  }
  revalidatePath(routes.admin);
  redirect(back("ignored"));
}
