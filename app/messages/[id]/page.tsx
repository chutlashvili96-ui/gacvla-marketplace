import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { Suspense } from "react";
import { FormMessage } from "@/components/auth/fields";
import { DealPanel, type DealStatus } from "@/components/messages/DealPanel";
import { ChatThread, type ChatMessage } from "@/components/messages/ChatThread";
import { BackButton } from "@/components/ui/BackButton";
import { Container } from "@/components/ui/Container";
import { getCurrentUser } from "@/lib/auth/session";
import { getPublicProfile } from "@/lib/data/profiles";
import { setUserBlocked } from "@/app/messages/actions";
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
    supabase.from("messages").select("id,sender_id,body,created_at,read_at").eq("conversation_id", id).order("created_at", { ascending: false }).limit(300),
  ]);
  if (!conversation || (conversation.buyer_id !== user.id && conversation.seller_id !== user.id)) notFound();
  const otherId = conversation.buyer_id === user.id ? conversation.seller_id : conversation.buyer_id;
  const [other, { data: listing }] = await Promise.all([
    getPublicProfile(otherId),
    supabase.from("listings").select("id,title,type,status").eq("id", conversation.listing_id).maybeSingle(),
  ]);
  const role = conversation.seller_id === user.id ? "giver" : "taker";
  const { data: dealRow } = await supabase.from("deals").select("id,status,offered_listing_id").eq("conversation_id", id).maybeSingle();
  const { data: ratedRow } = dealRow ? await supabase.from("ratings").select("id").eq("deal_id", dealRow.id).eq("rater_id", user.id).maybeSingle() : { data: null };
  const rated = Boolean(ratedRow);
  let offeredListing: { id: string; title: string } | null = null;
  if (dealRow?.offered_listing_id) {
    const { data } = await supabase.from("listings").select("id,title").eq("id", dealRow.offered_listing_id).maybeSingle();
    offeredListing = data;
  }
  let offerable: Array<{ id: string; title: string }> = [];
  if (role === "taker" && listing?.type === "exchange") {
    const { data } = await supabase.from("listings").select("id,title").eq("owner_id", user.id).eq("status", "active").eq("type", "exchange").order("created_at", { ascending: false }).limit(50);
    offerable = data ?? [];
  }
  const { data: blockRow } = await supabase.from("user_blocks").select("blocked_id").eq("blocker_id", user.id).eq("blocked_id", otherId).maybeSingle();
  const iBlocked = Boolean(blockRow);
  await supabase.from("messages").update({ read_at: new Date().toISOString() })
    .eq("conversation_id", id).neq("sender_id", user.id).is("read_at", null);

  const rows = ((messages ?? []) as MessageRow[]).toReversed().map<ChatMessage>((m) => ({
    id: m.id, mine: m.sender_id === user.id, body: m.body, time: timeFmt.format(new Date(m.created_at)), read: Boolean(m.read_at),
  }));
  const error = typeof query.error === "string" ? (query.error === "limit" ? "ძალიან ბევრ შეტყობინებას აგზავნი. ცოტა ხანში სცადე." : query.error === "blocked" ? "ამ მომხმარებელთან მიმოწერა შეუძლებელია." : "შეტყობინების გაგზავნა ვერ მოხერხდა. სცადე თავიდან.") : "";
  const dealNotice = query.deal === "unavailable" ? "ეს მოქმედება ახლა შეუძლებელია: ნივთი აღარ არის ხელმისაწვდომი ან მოთხოვნა უკვე გაგზავნილია." : query.deal === "error" ? "მოქმედება ვერ შესრულდა. სცადე თავიდან." : "";

  return (
    <Container className="py-6 sm:py-8">
      <BackButton fallbackHref="/messages" label="მიმოწერები" />
      <header className="mt-4 mb-4">
        <h1 className="type-heading text-xl text-ink sm:text-2xl">{other ? <Link href={`/u/${otherId}`} className="hover:underline">{other.fullName}</Link> : "მომხმარებელი"}</h1>
        {listing && <p className="mt-0.5 text-sm text-slate">განცხადება: <Link href={routes.listing(listing.id)} className="font-semibold text-ink underline underline-offset-4">{listing.title}</Link></p>}
      </header>
      {listing && <DealPanel conversationId={id} role={role} listing={listing} deal={dealRow ? { id: dealRow.id, status: dealRow.status as DealStatus, rated, offeredListing } : null} offerable={offerable} />}
      {dealNotice && <div className="mb-3"><FormMessage tone="error">{dealNotice}</FormMessage></div>}
      {error && <div className="mb-3"><FormMessage tone="error">{error}</FormMessage></div>}
      <form action={setUserBlocked} className="mb-3 flex justify-end">
        <input type="hidden" name="userId" value={otherId} />
        <input type="hidden" name="block" value={iBlocked ? "false" : "true"} />
        <input type="hidden" name="returnTo" value={`/messages/${id}`} />
        <button type="submit" className="text-[13px] font-semibold text-slate underline underline-offset-4 hover:text-ink">{iBlocked ? "მომხმარებლის განბლოკვა" : "მომხმარებლის დაბლოკვა"}</button>
      </form>
      {iBlocked && <div className="mb-3"><FormMessage tone="error">ეს მომხმარებელი დაბლოკილი გყავს — ვერც შენ მისწერ და ვერც ის გწერს.</FormMessage></div>}
      <ChatThread conversationId={id} listingId={conversation.listing_id} returnTo={`/messages/${id}`} messages={rows} />
    </Container>
  );
}
