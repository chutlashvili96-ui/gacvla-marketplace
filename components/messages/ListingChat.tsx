import { ChatThread, type ChatMessage } from "@/components/messages/ChatThread";
import { DealPanel, type DealStatus } from "@/components/messages/DealPanel";
import { ChatModal } from "@/components/messages/ChatModal";
import { FormMessage } from "@/components/auth/fields";
import { createSupabaseServerClient } from "@/lib/supabase/server";

const timeFmt = new Intl.DateTimeFormat("ka-GE", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", timeZone: "Asia/Tbilisi" });

interface ListingChatProps {
  listing: { id: string; title: string; type: string; status: string };
  userId: string;
  notice?: string;
}

/**
 * Chat with the owner, opened in a pop-up from a button on the listing page: existing conversation (if any),
 * the exchange / giveaway steps, and a box that starts the conversation with the first message.
 */
export async function ListingChat({ listing, userId, notice }: ListingChatProps) {
  const supabase = await createSupabaseServerClient();
  if (!supabase) return null;
  const { data: conversation } = await supabase.from("conversations").select("id")
    .eq("listing_id", listing.id).eq("buyer_id", userId).maybeSingle();

  let rows: ChatMessage[] = [];
  let deal: { id?: string; rated?: boolean; status: DealStatus; offeredListing: { id: string; title: string } | null } | null = null;
  let offerable: Array<{ id: string; title: string }> = [];

  if (conversation) {
    const [{ data: messages }, { data: dealRow }] = await Promise.all([
      supabase.from("messages").select("id,sender_id,body,created_at,read_at").eq("conversation_id", conversation.id).order("created_at", { ascending: false }).limit(300),
      supabase.from("deals").select("id,status,offered_listing_id").eq("conversation_id", conversation.id).maybeSingle(),
    ]);
    await supabase.from("messages").update({ read_at: new Date().toISOString() })
      .eq("conversation_id", conversation.id).neq("sender_id", userId).is("read_at", null);
    rows = (messages ?? []).toReversed().map((m) => ({ id: m.id, mine: m.sender_id === userId, body: m.body, time: timeFmt.format(new Date(m.created_at)), read: Boolean(m.read_at) }));
    if (dealRow) {
      let offeredListing: { id: string; title: string } | null = null;
      if (dealRow.offered_listing_id) {
        const { data } = await supabase.from("listings").select("id,title").eq("id", dealRow.offered_listing_id).maybeSingle();
        offeredListing = data;
      }
      const { data: ratedRow } = await supabase.from("ratings").select("id").eq("deal_id", dealRow.id).eq("rater_id", userId).maybeSingle();
      deal = { id: dealRow.id, rated: Boolean(ratedRow), status: dealRow.status as DealStatus, offeredListing };
    }
    if (listing.type === "exchange") {
      const { data } = await supabase.from("listings").select("id,title").eq("owner_id", userId).eq("status", "active").eq("type", "exchange").order("created_at", { ascending: false }).limit(50);
      offerable = data ?? [];
    }
  }

  const returnTo = `/listing/${listing.id}`;
  return (
    <ChatModal label={conversation ? "ჩატის გახსნა" : "მიწერე მფლობელს"} title={listing.title} hasNotice={Boolean(notice)}>
      <div className="mt-4">
        {notice && <div className="mb-3"><FormMessage tone="error">{notice}</FormMessage></div>}
        {conversation && <DealPanel conversationId={conversation.id} returnTo={returnTo} role="taker" listing={listing} deal={deal} offerable={offerable} />}
        <ChatThread conversationId={conversation?.id} listingId={listing.id} returnTo={returnTo} messages={rows} heightClass="h-[min(420px,55dvh)]" />
      </div>
    </ChatModal>
  );
}
