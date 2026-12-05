"use server";

import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth/session";
import { createSupabaseServerClient } from "@/lib/supabase/server";

const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export async function sendContactMessage(formData: FormData) {
  // Hidden field that real visitors never fill in.
  if (String(formData.get("website") ?? "")) redirect("/contact?sent=1");
  const name = String(formData.get("name") ?? "").trim().slice(0, 100);
  const email = String(formData.get("email") ?? "").trim().slice(0, 200);
  const message = String(formData.get("message") ?? "").trim();
  if (!name) redirect("/contact?error=name");
  if (!emailPattern.test(email)) redirect("/contact?error=email");
  if (message.length < 10 || message.length > 3000) redirect("/contact?error=message");
  const supabase = await createSupabaseServerClient();
  if (!supabase) redirect("/contact?error=save");
  const user = await getCurrentUser();
  const { error } = await supabase.from("contact_messages").insert({ user_id: user?.id ?? null, name, email, message });
  if (error) {
    console.error("Contact message failed:", error.code);
    if (error.message?.includes("rate_limited")) redirect("/contact?error=save");
    redirect("/contact?error=save");
  }
  redirect("/contact?sent=1");
}
