import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { MessageCircle } from "lucide-react";
import { RequireUser } from "@/components/auth/RequireUser";
import { BackButton } from "@/components/ui/BackButton";
import { Container } from "@/components/ui/Container";
import { getCurrentUser } from "@/lib/auth/session";
import { getPublicProfile } from "@/lib/data/profiles";
import { routes } from "@/lib/routes";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "მიმოწერები", robots: { index: false } };
const timeFmt = new Intl.DateTimeFormat("ka-GE", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", timeZone: "Asia/Tbilisi" });

export default function InboxPage() {
  return (
    <Suspense fallback={<div className="min-h-[60vh]" />}>
      <RequireUser returnTo="/messages"><Inbox /></RequireUser>
    </Suspense>
  );
}

interface Thread { id: string; otherId: string; title: string; last: string; lastAt: string; unread: number }

async function Inbox() {
  const user = await getCurrentUser();
  const supabase = await createSupabaseServerClient();
  const threads: Thread[] = [];
  if (user && supabase) {
    const { data: conversations } = await supabase.from("conversations")
      .select("id,listing_id,buyer_id,seller_id,created_at").order("created_at", { ascending: false }).limit(50);
    const list = conversations ?? [];
    const ids = list.map((c) => c.id);
    const listingIds = [...new Set(list.map((c) => c.listing_id))];
    const [{ data: msgs }, { data: listings }] = await Promise.all([
      ids.length ? supabase.from("messages").select("conversation_id,sender_id,body,created_at,read_at").in("conversation_id", ids).order("created_at", { ascending: false }).limit(500) : Promise.resolve({ data: [] }),
      listingIds.length ? supabase.from("listings").select("id,title").in("id", listingIds) : Promise.resolve({ data: [] }),
    ]);
    const titles = new Map((listings ?? []).map((l) => [l.id, l.title as string]));
    for (const c of list) {
      const mine = (msgs ?? []).filter((m) => m.conversation_id === c.id);
      const last = mine[0];
      threads.push({
        id: c.id,
        otherId: c.buyer_id === user.id ? c.seller_id : c.buyer_id,
        title: titles.get(c.listing_id) ?? "განცხადება",
        last: last?.body ?? "",
        lastAt: last?.created_at ?? c.created_at,
        unread: mine.filter((m) => m.sender_id !== user.id && !m.read_at).length,
      });
    }
    threads.sort((a, b) => b.lastAt.localeCompare(a.lastAt));
  }
  const names = new Map<string, string>();
  await Promise.all([...new Set(threads.map((t) => t.otherId))].map(async (id) => {
    const p = await getPublicProfile(id);
    names.set(id, p?.fullName ?? "მომხმარებელი");
  }));

  return (
    <Container className="py-8 sm:py-10">
      <BackButton fallbackHref={routes.account} />
      <h1 className="type-display mt-5 text-3xl text-ink sm:text-4xl">მიმოწერები</h1>
      {threads.length === 0 ? (
        <div className="mt-8 grid place-items-center rounded-2xl p-10 text-center ring-1 ring-line">
          <MessageCircle className="size-10 text-muted" aria-hidden="true" />
          <h2 className="mt-4 text-lg font-semibold text-ink">მიმოწერა ჯერ არ გაქვს</h2>
          <p className="mt-2 max-w-md text-sm text-slate">გახსენი განცხადება და დააჭირე „დაუკავშირდი“, რომ პირველი შეტყობინება გაგზავნო.</p>
        </div>
      ) : (
        <ul className="mt-6 divide-y divide-line overflow-hidden rounded-2xl ring-1 ring-line">
          {threads.map((t) => (
            <li key={t.id}>
              <Link href={`/messages/${t.id}`} className="flex items-center gap-3 p-4 hover:bg-mist">
                <span className="grid size-11 shrink-0 place-items-center rounded-full bg-saperavi-tint font-bold text-saperavi">{(names.get(t.otherId) ?? "?").charAt(0)}</span>
                <span className="min-w-0 flex-1">
                  <span className="flex items-baseline justify-between gap-2">
                    <span className={`truncate text-[15px] ${t.unread ? "font-bold" : "font-semibold"} text-ink`}>{names.get(t.otherId)}</span>
                    <time className="shrink-0 text-[11.5px] text-muted" dateTime={t.lastAt}>{timeFmt.format(new Date(t.lastAt))}</time>
                  </span>
                  <span className="block truncate text-[12.5px] text-slate">{t.title}</span>
                  <span className={`block truncate text-sm ${t.unread ? "font-semibold text-ink" : "text-slate"}`}>{t.last}</span>
                </span>
                {t.unread > 0 && <span className="grid min-w-6 place-items-center rounded-full bg-saperavi px-1.5 py-0.5 text-[11px] font-bold text-white">{t.unread}</span>}
              </Link>
            </li>
          ))}
        </ul>
      )}
    </Container>
  );
}
