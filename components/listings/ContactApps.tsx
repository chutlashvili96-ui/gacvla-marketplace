import { MessageCircle, Send } from "lucide-react";
import { whatsappLink, telegramLink } from "@/lib/contact-links";
import { createSupabaseServerClient } from "@/lib/supabase/server";

/**
 * Direct WhatsApp / Telegram chat with the owner. Shown only when the owner opted in;
 * the phone number never reaches the page unless the viewer is signed in and allowed to see it.
 */
export async function ContactApps({ listingId, title }: { listingId: string; title: string }) {
  const supabase = await createSupabaseServerClient();
  if (!supabase) return null;
  const { data, error } = await supabase.rpc("get_listing_contact", { p_listing_id: listingId });
  const row = (Array.isArray(data) ? data[0] : null) as { whatsapp_phone: string | null; telegram_phone: string | null; telegram_username: string | null } | null;
  if (error || !row) return null;
  const wa = whatsappLink(row.whatsapp_phone, `გამარჯობა! გაცვლა-გამოცვლაზე შენი განცხადება მაინტერესებს: ${title}`);
  const tg = telegramLink(row.telegram_username, row.telegram_phone);
  if (!wa && !tg) return null;
  const btn = "inline-flex h-11 flex-1 items-center justify-center gap-2 rounded-full glass-btn glass-btn-white px-4 text-sm font-semibold";
  return (
    <div className="mt-4">
      <p className="mb-2 text-[13px] font-semibold text-slate">ან დაუკავშირდი პირდაპირ:</p>
      <div className="flex flex-wrap gap-2">
        {wa && <a href={wa} data-ga-contact="whatsapp" data-ga-listing={listingId} target="_blank" rel="noopener noreferrer" className={btn}><MessageCircle className="size-4" aria-hidden="true" /> WhatsApp</a>}
        {tg && <a href={tg} data-ga-contact="telegram" data-ga-listing={listingId} target="_blank" rel="noopener noreferrer" className={btn}><Send className="size-4" aria-hidden="true" /> Telegram</a>}
      </div>
    </div>
  );
}
