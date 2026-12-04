import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { Suspense } from "react";
import { FormMessage } from "@/components/auth/fields";
import { ChatThread, type ChatMessage } from "@/components/messages/ChatThread";
import { BackButton } from "@/components/ui/BackButton";
import { Container } from "@/components/ui/Container";
import { getCurrentUser } from "@/lib/auth/session";
import { getPublicProfile } from "@/lib/data/profiles";
import { routes } from "@/lib/routes";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "მიმოწერა", robots: { index: false } };
const uuidPattern = /^[0-9a-f]{8}-[0-9a-f-]{27}$/i;
const timeFmt = new Intl.DateTimeFormat("ka-GE", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", timeZone: "Asia/Tbilisi" });

interface MessageRow { id: string; sender_id: string; body: string; created_at: string; read_at: string | null }

export default function MessageThreadPage({ params, searchParams }: PageProps<"/messages/[id]">) {
  return <Suspense fallback={<div className="min-h-[60vh]" />}><MessageThreadContent params={params} searchParams={searchParams} /></Suspense>;
}

async function MessageThreadContent({ params, searchParams }: PageProps<"/messages/[id]">) {
  const [{ id }, query, user] = await Promise.all([params, searchParams, getCurrentUser()]);
  if (!user) redirect(routes.loginThen(`/messages/${id}`));
  if (!uuidPattern.test(id)) notFound();
  const supabase = await createSupabaseServerClient();
  if (!supabase) redirect(routes.account);
  const [{ data: conversation }, { data: messages }] = await Promise.all([
    supabase.from("conversations").select("id,listing_id,buyer_id,seller_id").eq("id", id).maybeSingle(),
    supabase.from("messages").select("id,sender_id,body,created_at,read_at").eq("conversation_id", id).order("created_at", { ascending: true }).limit(300),
  ]);
  if (!conversation || (conversation.buyer_id !== user.id && conversation.seller_id !== user.id)) notFound();
  const otherId = conversation.buyer_id === user.id ? conversation.seller_id : conversation.buyer_id;
  const [other, { data: listing }] = await Promise.all([
    getPublicProfile(otherId),
    supabase.from("listings").select("id,title").eq("id", conversation.listing_id).maybeSingle(),
  ]);
  await supabase.from("messages").update({ read_at: new Date().toISOString() })
    .eq("conversation_id", id).neq("sender_id", user.id).is("read_at", null);

  const rows = ((messages ?? []) as MessageRow[]).map<ChatMessage>((m) => ({
    id: m.id, mine: m.sender_id === user.id, body: m.body, time: timeFmt.format(new Date(m.created_at)), read: Boolean(m.read_at),
  }));
  const error = typeof query.error === "string";

  return (
    <Container className="py-6 sm:py-8">
      <BackButton fallbackHref="/messages" label="მიმოწერები" />
      <header className="mt-4 mb-4">
        <h1 className="type-heading text-xl text-ink sm:text-2xl">{other ? <Link href={`/u/${otherId}`} className="hover:underline">{other.fullName}</Link> : "მომხმარებელი"}</h1>
        {listing && <p className="mt-0.5 text-sm text-slate">განცხადება: <Link href={routes.listing(listing.id)} className="font-semibold text-ink underline underline-offset-4">{listing.title}</Link></p>}
      </header>
      {error && <div className="mb-3"><FormMessage tone="error">შეტყობინების გაგზავნა ვერ მოხერხდა. სცადე თავიდან.</FormMessage></div>}
      <ChatThread conversationId={id} messages={rows} />
    </Container>
  );
}
