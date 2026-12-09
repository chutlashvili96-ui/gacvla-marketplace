"use client";

import clsx from "clsx";
import { LoaderCircle, Sparkles } from "lucide-react";
import { useRef, useState } from "react";
import { resizeImage } from "@/lib/image-resize";
import { NOTE_MAX, type ListingDraft } from "@/lib/ai/draft";

interface Props {
  photos: { key: string; file: File }[];
  categoryNames: Record<string, string>;
  /** Called after the suggestion was written into the form fields. */
  onApplied: () => void;
}

const errorText: Record<string, string> = {
  login: "შესვლის ვადა გავიდა. გვერდი გადატვირთე და ისევ შედი.",
  user_limit: "დღეს AI-ის ყველა ცდა გამოიყენე. განცხადება ხელით შეავსე ან ხვალ სცადე.",
  global_limit: "AI დღეს ძალიან დატვირთულია. განცხადება ხელით შეავსე ან მოგვიანებით სცადე.",
  quota: "AI დღეს ძალიან დატვირთულია. განცხადება ხელით შეავსე ან მოგვიანებით სცადე.",
  timeout: "AI-მ დიდხანს დაიგვიანა. სცადე ისევ.",
  not_configured: "AI ფუნქცია ჯერ ჩართული არ არის. განცხადება ხელით შეავსე.",
  bad_input: "ფოტოები ვერ გავაანალიზე. სცადე სხვა ფოტო ან შეავსე ხელით.",
};
const fallbackError = "AI-მ ვერ უპასუხა. განცხადება ხელით შეგიძლია შეავსო.";

async function toBase64(file: File): Promise<string> {
  const bytes = new Uint8Array(await file.arrayBuffer());
  let binary = "";
  for (let i = 0; i < bytes.length; i += 0x8000) binary += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(binary);
}

/** Writes a value into an (uncontrolled) form field and tells listeners about it. */
function setField(form: HTMLFormElement, name: string, value: string) {
  const el = form.elements.namedItem(name);
  if (!el || el instanceof RadioNodeList) return;
  const field = el as HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement;
  field.value = value;
  field.dispatchEvent(new Event(field instanceof HTMLSelectElement ? "change" : "input", { bubbles: true }));
}

export function AiAssistPanel({ photos, categoryNames, onApplied }: Props) {
  const rootRef = useRef<HTMLDivElement>(null);
  const lastRun = useRef<{ sig: string; draft: ListingDraft } | null>(null);
  const [busy, setBusy] = useState(false);
  const [draft, setDraft] = useState<ListingDraft | null>(null);
  const [error, setError] = useState("");
  const [note, setNote] = useState("");
  const [withKeywords, setWithKeywords] = useState(true);

  async function generate() {
    const form = rootRef.current?.closest("form");
    if (!form || busy || photos.length === 0) return;
    const type = (form.elements.namedItem("type") as RadioNodeList | null)?.value || "free";
    const used = photos.slice(0, 3);
    // Same photos, same type, same note: show the earlier answer instead of asking Gemini again.
    const sig = `${used.map((p) => p.key).join(",")}|${type}|${note.trim()}`;
    if (lastRun.current?.sig === sig) { setDraft(lastRun.current.draft); setError(""); return; }

    setBusy(true);
    setError("");
    try {
      const images = [];
      for (const p of used) {
        const small = await resizeImage(p.file, 768, 0.8);
        images.push({ mime: small.type, data: await toBase64(small) });
      }
      const res = await fetch("/api/ai/listing-draft", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ images, type, note }),
      });
      const json = (await res.json().catch(() => ({}))) as { draft?: ListingDraft; error?: string };
      if (!res.ok || !json.draft) { setError(errorText[json.error ?? ""] ?? fallbackError); return; }
      lastRun.current = { sig, draft: json.draft };
      setDraft(json.draft);
    } catch {
      setError(fallbackError);
    } finally {
      setBusy(false);
    }
  }

  function apply() {
    const form = rootRef.current?.closest("form");
    if (!form || !draft) return;
    setField(form, "title", draft.title);
    const keywords = withKeywords && draft.keywords.length ? `\n\nსაკვანძო სიტყვები: ${draft.keywords.join(", ")}` : "";
    setField(form, "description", `${draft.description}${keywords}`.slice(0, 5000));
    if (draft.category) setField(form, "category", draft.category);
    if (draft.suggestedPrice) setField(form, "price", String(draft.suggestedPrice));
    onApplied();
  }

  return (
    <div ref={rootRef} className="mt-6 rounded-[var(--radius-card)] bg-saperavi-tint/60 p-5 ring-1 ring-saperavi/20">
      <div className="flex items-start gap-3">
        <span className="grid size-9 shrink-0 place-items-center rounded-full bg-saperavi text-white"><Sparkles className="size-[18px]" aria-hidden="true" /></span>
        <div className="min-w-0">
          <h3 className="text-[15px] font-semibold text-ink">AI დაგეხმარება განცხადების დაწერაში</h3>
          <p className="mt-0.5 text-[13.5px] leading-relaxed text-slate">ფოტოებიდან შევთავაზებთ კატეგორიას, სათაურს და აღწერას. ყველაფრის შესწორება შეგეძლება გამოქვეყნებამდე.</p>
        </div>
      </div>

      {!draft && (
        <label className="mt-4 block">
          <span className="mb-1.5 block text-[13px] font-semibold text-ink-soft">რაც ფოტოზე არ ჩანს (არასავალდებულო)</span>
          <input
            value={note}
            onChange={(e) => setNote(e.target.value.slice(0, NOTE_MAX))}
            disabled={busy}
            placeholder="მაგ.: მარკა, ზომა, რა დაზიანებაა, რამდენი წელია გამოყენებული"
            className="h-11 w-full rounded-[var(--radius-control)] bg-paper px-3 text-sm text-ink outline-none ring-1 ring-line hover:ring-line-strong focus:ring-2 focus:ring-saperavi"
          />
        </label>
      )}

      {error && <p className="mt-3 rounded-xl bg-paper px-4 py-3 text-sm text-ink-soft ring-1 ring-line" role="alert">{error}</p>}

      {draft && !draft.recognized && (
        <div className="mt-4 rounded-xl bg-paper p-4 text-sm text-ink-soft ring-1 ring-line" role="status">
          <p className="font-semibold text-ink">ფოტოდან ვერ გავარკვიე, რა ნივთია.</p>
          {draft.questions.length > 0 && <ul className="mt-2 list-disc space-y-1 pl-5">{draft.questions.map((q) => <li key={q}>{q}</li>)}</ul>}
          <p className="mt-2">დაწერე ეს ზემოთ შენიშვნაში და სცადე თავიდან, ან შეავსე ხელით.</p>
        </div>
      )}

      {draft?.recognized && (
        <div className="mt-4 rounded-xl bg-paper p-4 ring-1 ring-line" role="status">
          <dl className="grid gap-3 text-sm">
            {draft.category && <div><dt className="text-[12px] font-medium text-muted">კატეგორია</dt><dd className="font-semibold text-ink">{categoryNames[draft.category] ?? draft.category}</dd></div>}
            <div><dt className="text-[12px] font-medium text-muted">სათაური</dt><dd className="font-semibold text-ink">{draft.title}</dd></div>
            <div><dt className="text-[12px] font-medium text-muted">აღწერა</dt><dd className="whitespace-pre-line leading-relaxed text-ink-soft">{draft.description}</dd></div>
            {draft.suggestedPrice && <div><dt className="text-[12px] font-medium text-muted">სავარაუდო ფასი</dt><dd className="font-semibold text-ink">{draft.suggestedPrice} ₾ <span className="font-normal text-slate">{draft.priceNote}</span></dd></div>}
            {draft.keywords.length > 0 && (
              <div>
                <dt className="text-[12px] font-medium text-muted">საკვანძო სიტყვები</dt>
                <dd className="mt-1 flex flex-wrap gap-1.5">{draft.keywords.map((k) => <span key={k} className="rounded-full bg-mist px-2.5 py-1 text-[12.5px] text-ink-soft">{k}</span>)}</dd>
                <label className="mt-2 flex items-center gap-2 text-[13px] text-ink-soft">
                  <input type="checkbox" checked={withKeywords} onChange={(e) => setWithKeywords(e.target.checked)} className="size-4 accent-saperavi" />
                  დაემატოს აღწერაში (ძებნაში უფრო ადვილად ჩანს)
                </label>
              </div>
            )}
          </dl>
        </div>
      )}

      <div className="mt-4 flex flex-wrap items-center gap-3">
        {draft?.recognized ? (
          <>
            <button type="button" onClick={apply} className="inline-flex h-11 items-center gap-2 rounded-full bg-saperavi px-5 text-sm font-semibold text-white transition-colors hover:bg-saperavi-deep">ფორმაში ჩაწერა და შემოწმება</button>
            <button type="button" onClick={() => { setDraft(null); lastRun.current = null; }} className="text-[14px] font-medium text-slate underline-offset-4 hover:text-ink hover:underline">თავიდან შექმნა</button>
          </>
        ) : (
          <button type="button" onClick={generate} disabled={busy || photos.length === 0} className={clsx("inline-flex h-11 items-center gap-2 rounded-full bg-saperavi px-5 text-sm font-semibold text-white transition-colors hover:bg-saperavi-deep", (busy || photos.length === 0) && "opacity-60")}>
            {busy ? <LoaderCircle className="size-4 animate-spin" aria-hidden="true" /> : <Sparkles className="size-4" aria-hidden="true" />}
            {busy ? "AI ათვალიერებს ფოტოებს…" : "✨ შექმენი AI-ით"}
          </button>
        )}
      </div>
      <p className="mt-3 text-[12.5px] leading-relaxed text-muted">AI შეიძლება შეცდეს, ამიტომ გამოქვეყნებამდე გადაამოწმე. ფოტოები და შენიშვნა ანალიზისთვის Google Gemini-ს იგზავნება, ამიტომ პირადი მონაცემები არ ჩაწერო და ფოტოზე არ გამოჩნდეს.</p>
    </div>
  );
}
