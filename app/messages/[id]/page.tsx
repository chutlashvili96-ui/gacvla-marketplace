import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { Suspense } from "react";
import { ArrowLeft } from "lucide-react";
import { sendMessage } from "@/app/messages/actions";
import { FormMessage } from "@/components/auth/fields";
import { Container } from "@/components/ui/Container";
import { getCurrentUser } from "@/lib/auth/session";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { routes } from "@/lib/routes";

export const metadata: Metadata = { title: "შეტყობინებები" };
const uuidPattern = /^[0-9a-f]{8}-[0-9a-f-]{27}$/i;
const dateFmt = new Intl.DateTimeFormat("ka-GE", { dateStyle: "short", timeStyle: "short", timeZone: "Asia/Tbilisi" });

interface MessageRow { id: string; sender_id: string; body: string; created_at: string }

export default function MessageThreadPage({ params, searchParams }: PageProps<"/messages/[id]">) {
  return <Suspense fallback={<div className="min-h-[60vh]" />}><MessageThreadContent params={params} searchParams={searchParams} /></Suspense>;
}

async function MessageThreadContent({ params, searchParams }: PageProps<"/messages/[id]">) {
  const [{ id }, query, user] = await Promise.all([params, searchParams, getCurrentUser()]);
  if (!user) redirect(routes.loginThen(routes.account));
  if (!uuidPattern.test(id)) notFound();
  const supabase = await createSupabaseServerClient();
  if (!supabase) redirect(routes.account);
  const [{ data: conversation }, { data: messages }] = await Promise.all([
    supabase.from("conversations").select("id,listing_id,buyer_id,seller_id").eq("id", id).maybeSingle(),
    supabase.from("messages").select("id,sender_id,body,created_at").eq("conversation_id", id).order("created_at", { ascending: true }).limit(200),
  ]);
  if (!conversation || (conversation.buyer_id !== user.id && conversation.seller_id !== user.id)) notFound();
  const messageRows = (messages ?? []) as MessageRow[];
  await supabase.from("messages").update({ read_at: new Date().toISOString() })
    .eq("conversation_id", id).neq("sender_id", user.id).is("read_at", null);
  const error = typeof query.error === "string" ? query.error : "";

  return (
    <Container className="py-10 sm:py-14">
      <Link href={routes.account} className="inline-flex items-center gap-2 text-sm font-semibold text-slate hover:text-ink"><ArrowLeft className="size-4" aria-hidden="true" />კაბინეტში დაბრუნება</Link>
      <header className="mt-6"><h1 className="type-display text-3xl text-ink">შეტყობინებები</h1><p className="mt-1 text-sm text-slate">განცხადების ID: {conversation.listing_id}</p></header>
      {error && <div className="mt-5"><FormMessage tone="error">შეტყობინების გაგზავნა ვერ მოხერხდა.</FormMessage></div>}
      <section className="mt-6 rounded-2xl p-5 ring-1 ring-line sm:p-6">
        <ol className="space-y-4" aria-label="მიმოწერა">
          {messageRows.map((message) => (
            <li key={message.id} className={`max-w-[85%] rounded-2xl p-4 ${message.sender_id === user.id ? "ml-auto bg-saperavi-tint" : "bg-mist"}`}>
              <p className="whitespace-pre-wrap break-words text-sm text-ink">{message.body}</p>
              <time className="mt-2 block text-right text-[11px] text-muted" dateTime={message.created_at}>{dateFmt.format(new Date(message.created_at))}</time>
            </li>
          ))}
          {!messageRows.length && <li className="py-8 text-center text-sm text-slate">ჯერ შეტყობინებები არ არის.</li>}
        </ol>
        <form action={sendMessage} className="mt-6 border-t border-line pt-5">
          <input type="hidden" name="conversationId" value={id} />
          <label htmlFor="message-body" className="mb-2 block text-sm font-semibold text-ink">ახალი შეტყობინება</label>
          <textarea id="message-body" name="body" rows={4} maxLength={4000} required className="w-full rounded-xl bg-paper p-3 text-sm text-ink outline-none ring-1 ring-line-strong focus:ring-2 focus:ring-ink" />
          <button type="submit" className="mt-3 inline-flex h-11 items-center justify-center rounded-xl bg-saperavi px-4 text-sm font-semibold text-white hover:bg-saperavi-deep">გაგზავნა</button>
        </form>
      </section>
    </Container>
  );
}
