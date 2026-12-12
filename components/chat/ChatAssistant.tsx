"use client";

import clsx from "clsx";
import { LoaderCircle, MessageCircle, SendHorizontal, Sparkles, X } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { CHAT_MAX_INPUT, CHAT_MAX_MESSAGES, type ChatListing } from "@/lib/ai/chat-limits";

interface Msg { role: "user" | "bot"; text: string; links?: { href: string; label: string }[]; listings?: ChatListing[] }

const greeting = (name: string, signedIn: boolean): Msg => ({
  role: "bot",
  text: `გამარჯობა${name ? `, ${name}` : ""}! მე გაცვლა-ასისტენტი ვარ. ${signedIn ? "მოგძებნი განცხადებებს, დაგეხმარები საკუთარის დამატებაში და მოგცემ რჩევებს უსაფრთხო გაცვლაზე." : "დაგეხმარები რეგისტრაციაში, განცხადების პოვნასა და დამატებაში."} რა გაინტერესებს?`,
});
const quickGuest = ["როგორ დავარეგისტრირდე?", "მომძებნე ველოსიპედი", "როგორ დავამატო განცხადება?"];
const quickMember = ["მომძებნე უფასო ავეჯი", "რჩევები კარგი განცხადებისთვის", "როგორ ვიყო უსაფრთხო გაცვლისას?"];
const errors: Record<string, string> = {
  user_limit: "დღეს ბევრი კითხვა დასვი და ლიმიტი ამოიწურა. ხვალ ისევ მოგეხმარები, ახლა კი იხილე „დახმარება“.",
  global_limit: "ასისტენტი დღეს ძალიან დატვირთულია. სცადე მოგვიანებით ან გახსენი „დახმარება“.",
  quota: "ასისტენტი დღეს ძალიან დატვირთულია. სცადე მოგვიანებით ან გახსენი „დახმარება“.",
  timeout: "პასუხი დაგვიანდა. სცადე ისევ.",
};
const fallback = "ასისტენტმა ახლა ვერ უპასუხა. სცადე ისევ ან გახსენი „დახმარება“.";
// Pages with their own bottom controls: the button would cover them.
const hiddenOn = [/^\/listings\/new/, /^\/listing\/[^/]+\/edit/, /^\/messages\/[^/]+/];

export function ChatAssistant({ enabled, firstName = "", signedIn = false }: { enabled: boolean; firstName?: string; signedIn?: boolean }) {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const [msgs, setMsgs] = useState<Msg[]>(() => [greeting(firstName, signedIn)]);
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const logRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => { logRef.current?.scrollTo({ top: logRef.current.scrollHeight }); }, [msgs, busy, open]);
  useEffect(() => {
    if (!open) return;
    inputRef.current?.focus();
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") setOpen(false); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  if (!enabled || hiddenOn.some((re) => re.test(pathname))) return null;

  async function send(raw: string) {
    const value = raw.trim();
    if (!value || busy) return;
    const next: Msg[] = [...msgs, { role: "user", text: value }];
    setMsgs(next);
    setText("");
    setBusy(true);
    try {
      const res = await fetch("/api/ai/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ messages: next.slice(-CHAT_MAX_MESSAGES).map(({ role, text: t }) => ({ role, text: t })) }),
      });
      const json = (await res.json().catch(() => ({}))) as { reply?: string; links?: Msg["links"]; listings?: ChatListing[]; error?: string };
      setMsgs([...next, json.reply && res.ok ? { role: "bot", text: json.reply, links: json.links, listings: json.listings } : { role: "bot", text: errors[json.error ?? ""] ?? fallback, links: [{ href: "/help", label: "დახმარება" }] }]);
    } catch {
      setMsgs([...next, { role: "bot", text: fallback, links: [{ href: "/help", label: "დახმარება" }] }]);
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      {!open && (
        <button
          type="button"
          onClick={() => setOpen(true)}
          className="fixed right-4 bottom-[calc(4rem+env(safe-area-inset-bottom)+0.75rem)] z-40 inline-flex h-12 items-center gap-2 rounded-full bg-saperavi px-4 text-sm font-semibold text-white shadow-lg transition-colors hover:bg-saperavi-deep focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-saperavi lg:bottom-6 lg:right-6"
        >
          <MessageCircle className="size-5" aria-hidden="true" />
          დახმარება
        </button>
      )}

      {open && (
        <div
          role="dialog"
          aria-label="გაცვლა-ასისტენტი"
          className="fixed inset-0 z-[60] flex flex-col bg-paper pt-[env(safe-area-inset-top)] sm:inset-auto sm:right-6 sm:bottom-6 sm:h-[34rem] sm:max-h-[calc(100dvh-3rem)] sm:w-[24rem] sm:rounded-[var(--radius-card)] sm:pt-0 sm:shadow-2xl sm:ring-1 sm:ring-line"
        >
          <div className="flex items-center gap-3 border-b border-line px-4 py-3">
            <span className="grid size-9 place-items-center rounded-full bg-saperavi text-white"><Sparkles className="size-[18px]" aria-hidden="true" /></span>
            <div className="min-w-0 flex-1">
              <p className="text-[15px] font-semibold text-ink">გაცვლა-ასისტენტი</p>
              <p className="text-[12.5px] text-slate">ძებნაში, განცხადებებსა და რჩევებში გეხმარები</p>
            </div>
            <button type="button" onClick={() => setOpen(false)} aria-label="ჩათის დახურვა" className="grid size-10 place-items-center rounded-full text-slate hover:bg-mist hover:text-ink">
              <X className="size-5" aria-hidden="true" />
            </button>
          </div>

          <div ref={logRef} className="flex-1 space-y-3 overflow-y-auto px-4 py-4" role="log" aria-live="polite">
            {msgs.map((m, i) => (
              <div key={i} className={clsx("flex", m.role === "user" ? "justify-end" : "justify-start")}>
                <div className={clsx("max-w-[85%] rounded-2xl px-3.5 py-2.5 text-[14.5px] leading-relaxed", m.role === "user" ? "bg-saperavi text-white" : "bg-mist text-ink")}>
                  <p className="whitespace-pre-line">{m.text}</p>
                  {m.listings && m.listings.length > 0 && (
                    <ul className="mt-2.5 space-y-2">
                      {m.listings.map((l) => (
                        <li key={l.id}>
                          <Link href={`/listing/${l.id}`} onClick={() => setOpen(false)} className="flex items-center gap-3 rounded-xl bg-paper p-2 ring-1 ring-line hover:ring-saperavi">
                            {l.image
                              // eslint-disable-next-line @next/next/no-img-element
                              ? <img src={l.image} alt="" loading="lazy" className="size-14 shrink-0 rounded-lg bg-mist object-cover" />
                              : <span className="size-14 shrink-0 rounded-lg bg-mist" aria-hidden="true" />}
                            <span className="min-w-0">
                              <span className="line-clamp-2 block text-[14px] font-semibold text-ink">{l.title}</span>
                              <span className="block truncate text-[12.5px] text-slate">{l.meta}</span>
                            </span>
                          </Link>
                        </li>
                      ))}
                    </ul>
                  )}
                  {m.links && m.links.length > 0 && (
                    <div className="mt-2 flex flex-wrap gap-2">
                      {m.links.map((l) => (
                        <Link key={l.href} href={l.href} onClick={() => setOpen(false)} className="rounded-full bg-paper px-3 py-1.5 text-[13px] font-semibold text-saperavi ring-1 ring-line hover:ring-saperavi">{l.label}</Link>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            ))}
            {busy && (
              <div className="flex justify-start"><div className="inline-flex items-center gap-2 rounded-2xl bg-mist px-3.5 py-2.5 text-[14px] text-slate"><LoaderCircle className="size-4 animate-spin" aria-hidden="true" />ვწერ პასუხს…</div></div>
            )}
            {msgs.length === 1 && !busy && (
              <div className="flex flex-wrap gap-2 pt-1">
                {(signedIn ? quickMember : quickGuest).map((q) => (
                  <button key={q} type="button" onClick={() => send(q)} className="rounded-full bg-paper px-3.5 py-2 text-[13.5px] font-medium text-ink ring-1 ring-line hover:ring-saperavi">{q}</button>
                ))}
              </div>
            )}
          </div>

          <form onSubmit={(e) => { e.preventDefault(); void send(text); }} className="border-t border-line px-3 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
            <div className="flex items-center gap-2">
              <input
                ref={inputRef}
                value={text}
                onChange={(e) => setText(e.target.value)}
                maxLength={CHAT_MAX_INPUT}
                placeholder="დაწერე შეკითხვა…"
                aria-label="შეკითხვა"
                className="h-11 min-w-0 flex-1 rounded-full bg-paper px-4 text-[15px] text-ink outline-none ring-1 ring-line hover:ring-line-strong focus:ring-2 focus:ring-saperavi"
              />
              <button type="submit" disabled={busy || !text.trim()} aria-label="გაგზავნა" className="grid size-11 shrink-0 place-items-center rounded-full bg-saperavi text-white transition-colors hover:bg-saperavi-deep disabled:opacity-50">
                <SendHorizontal className="size-5" aria-hidden="true" />
              </button>
            </div>
            <p className="mt-2 text-[11.5px] leading-snug text-muted">AI შეიძლება შეცდეს. შეკითხვები Google Gemini-ს იგზავნება, ამიტომ პაროლი და პირადი მონაცემები არ დაწერო.</p>
          </form>
        </div>
      )}
    </>
  );
}
