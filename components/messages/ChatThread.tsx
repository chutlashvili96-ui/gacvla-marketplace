"use client";

import { useEffect, useRef, useState, type KeyboardEvent } from "react";
import { useRouter } from "next/navigation";
import { Send } from "lucide-react";
import { sendChatMessage } from "@/app/messages/actions";

export interface ChatMessage { id: string; mine: boolean; body: string; time: string; read: boolean }

/** Chat bubbles with auto-scroll, background refresh and Enter-to-send (Shift+Enter = new line). */
export function ChatThread({ conversationId, listingId, returnTo, messages, heightClass }: {
  /** Missing until the first message is sent. */
  conversationId?: string;
  listingId: string;
  returnTo: string;
  messages: ChatMessage[];
  heightClass?: string;
}) {
  const router = useRouter();
  const endRef = useRef<HTMLDivElement>(null);
  const formRef = useRef<HTMLFormElement>(null);
  const [text, setText] = useState("");

  useEffect(() => { endRef.current?.scrollIntoView({ block: "end" }); }, [messages.length]);

  // Pick up new messages from the other person while the tab is open.
  useEffect(() => {
    const id = setInterval(() => { if (document.visibilityState === "visible") router.refresh(); }, 8000);
    return () => clearInterval(id);
  }, [router]);

  const onKeyDown = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    if (event.key === "Enter" && !event.shiftKey && !event.nativeEvent.isComposing) {
      event.preventDefault();
      if (text.trim()) formRef.current?.requestSubmit();
    }
  };

  return (
    <div className={`flex ${heightClass ?? "h-[calc(100dvh-15rem)] min-h-[360px]"} flex-col overflow-hidden rounded-2xl ring-1 ring-line`}>
      <ol className="flex-1 space-y-2 overflow-y-auto bg-mist p-4" aria-label="მიმოწერა" aria-live="polite">
        {messages.map((m) => (
          <li key={m.id} className={`flex ${m.mine ? "justify-end" : "justify-start"}`}>
            <div className={`max-w-[82%] rounded-2xl px-3.5 py-2 ${m.mine ? "rounded-br-md bg-saperavi text-white" : "rounded-bl-md bg-paper text-ink ring-1 ring-line"}`}>
              <p className="whitespace-pre-wrap break-words text-[14.5px] leading-snug">{m.body}</p>
              <p className={`mt-1 text-right text-[10.5px] ${m.mine ? "text-white/75" : "text-muted"}`}>{m.time}{m.mine && (m.read ? " · ნანახია" : "")}</p>
            </div>
          </li>
        ))}
        {!messages.length && <li className="py-10 text-center text-sm text-slate">დაწერე პირველი შეტყობინება.</li>}
        <div ref={endRef} />
      </ol>
      <form
        ref={formRef}
        action={async (formData) => { setText(""); await sendChatMessage(formData); }}
        className="flex items-end gap-2 border-t border-line bg-paper p-3"
      >
        {conversationId && <input type="hidden" name="conversationId" value={conversationId} />}
        <input type="hidden" name="listingId" value={listingId} />
        <input type="hidden" name="returnTo" value={returnTo} />
        <label htmlFor="chat-body" className="sr-only">ახალი შეტყობინება</label>
        <textarea
          id="chat-body" name="body" rows={1} maxLength={4000} required value={text}
          onChange={(e) => setText(e.target.value)} onKeyDown={onKeyDown}
          placeholder="დაწერე შეტყობინება…"
          className="max-h-32 min-h-11 flex-1 resize-none rounded-xl bg-mist px-3 py-2.5 text-sm text-ink outline-none ring-1 ring-line focus:ring-2 focus:ring-saperavi"
        />
        <button type="submit" aria-label="გაგზავნა" className="grid size-11 shrink-0 place-items-center rounded-xl bg-saperavi text-white hover:bg-saperavi-deep">
          <Send className="size-5" aria-hidden="true" />
        </button>
      </form>
    </div>
  );
}
