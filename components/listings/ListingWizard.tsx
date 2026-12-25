"use client";

import clsx from "clsx";
import { ArrowLeft, ArrowRight, Check, ImagePlus, LoaderCircle, ShieldCheck, Trash2, TriangleAlert } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, useSyncExternalStore, type KeyboardEvent, type MouseEvent, type ReactNode } from "react";
import { trackEvent } from "@/lib/analytics/client";
import { AiAssistPanel } from "@/components/listings/AiAssistPanel";
import { toAiImages } from "@/lib/ai/client";
import type { PhotoVerdict } from "@/lib/ai/photocheck";
import { buttonClasses } from "@/components/ui/Button";
import { resizeImage } from "@/lib/image-resize";
import { MAX_PHOTOS, photoSelectionError, uploadListingPhoto } from "@/lib/listing-photos";
import { routes } from "@/lib/routes";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";

export interface WizardStep {
  title: string;
  lead: string;
  /** Short name in the progress bar. */
  short: string;
  node: ReactNode;
}

interface PickedPhoto { key: string; file: File; url: string }
interface PhotoCheck { sig: string; keys: string[]; state: "running" | "done" | "failed"; verdict: PhotoVerdict | null }

type CreateWithPhotos = (formData: FormData) => Promise<{ ok: true; id: string } | { ok: false; message: string }>;

interface ListingWizardProps {
  steps: WizardStep[];
  submitLabel: string;
  /** When set, a final photo step is added and the listing is created through this action. */
  createWithPhotos?: CreateWithPhotos;
  /** Show the AI helper in the photo step (only when the server has a Gemini key). */
  aiEnabled?: boolean;
  categoryNames?: Record<string, string>;
}

/**
 * Shows the form's parts one step at a time. Every step stays in the page (only hidden),
 * so all fields are submitted together. Before JavaScript loads, all steps are visible
 * one under another and the form posts normally.
 */
export function ListingWizard({ steps, submitLabel, createWithPhotos, aiEnabled, categoryNames }: ListingWizardProps) {
  const router = useRouter();
  // false while the server renders and during hydration, true afterwards.
  const enhanced = useSyncExternalStore(() => () => {}, () => true, () => false);
  const [step, setStep] = useState(0);
  const [photos, setPhotos] = useState<PickedPhoto[]>([]);
  const [photoNote, setPhotoNote] = useState("");
  const [picking, setPicking] = useState(false);
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState("");
  const [error, setError] = useState("");
  const [aiNotice, setAiNotice] = useState(false);
  const [check, setCheck] = useState<PhotoCheck | null>(null);
  const inflight = useRef<{ sig: string; promise: Promise<PhotoVerdict | null> } | null>(null);
  const rootRef = useRef<HTMLDivElement>(null);
  const panels = useRef<(HTMLDivElement | null)[]>([]);
  const stepChangedAt = useRef(0);
  const photosRef = useRef<PickedPhoto[]>([]);

  const withPhotos = Boolean(createWithPhotos) && enhanced;
  const total = steps.length + (withPhotos ? 1 : 0);
  const last = total - 1;
  const names = [...steps.map((s) => s.short), ...(withPhotos ? ["ფოტოები"] : [])];

  useEffect(() => {
    photosRef.current = photos;
  }, [photos]);
  useEffect(() => () => { photosRef.current.forEach((p) => URL.revokeObjectURL(p.url)); }, []);

  function valid(i: number, report = true) {
    const fields = panels.current[i]?.querySelectorAll<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>("input, select, textarea") ?? [];
    for (const f of Array.from(fields)) {
      if (!f.checkValidity()) { if (report) f.reportValidity(); return false; }
    }
    return true;
  }

  function go(to: number) {
    stepChangedAt.current = Date.now();
    setStep(to);
    // The text may have changed since the last check; same photos and same text reuse the earlier answer.
    if (to === steps.length && photosRef.current.length > 0) void runCheck(photosRef.current);
    requestAnimationFrame(() => {
      // Leaflet needs to re-measure its box after the step becomes visible.
      window.dispatchEvent(new Event("resize"));
      const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      rootRef.current?.scrollIntoView({ block: "start", behavior: reduce ? "auto" : "smooth" });
    });
  }

  function next() { if (step >= steps.length || valid(step)) go(Math.min(step + 1, last)); }

  function onKeyDown(e: KeyboardEvent<HTMLDivElement>) {
    if (!enhanced || e.key !== "Enter") return;
    const el = e.target as HTMLElement;
    if (el.tagName === "TEXTAREA" || el.tagName === "BUTTON") return;
    // Enter in a field moves on; it never publishes by accident.
    e.preventDefault();
    if (step < last) next();
  }

  /** Asks the AI whether the photos fit the text and whether anything prohibited is shown. Never throws; null = no answer. */
  function runCheck(list: PickedPhoto[]): Promise<PhotoVerdict | null> {
    const form = rootRef.current?.closest("form");
    if (!aiEnabled || !form || list.length === 0) return Promise.resolve(null);
    const read = (name: string) => (form.elements.namedItem(name) as HTMLInputElement | null)?.value ?? "";
    const type = (form.elements.namedItem("type") as RadioNodeList | null)?.value || "free";
    const title = read("title"), description = read("description");
    const keys = list.slice(0, 6).map((p) => p.key);
    const sig = `${keys.join(",")}|${type}|${title}|${description}`;
    // Same photos and same text: reuse the earlier answer instead of asking again.
    if (inflight.current?.sig === sig) return inflight.current.promise;
    setCheck({ sig, keys, state: "running", verdict: null });
    const promise = (async () => {
      try {
        const images = await toAiImages(list.slice(0, 6).map((p) => p.file));
        const res = await fetch("/api/ai/photo-check", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ images, type, title, description }) });
        const json = (await res.json().catch(() => ({}))) as { verdict?: PhotoVerdict };
        if (!res.ok || !json.verdict) { setCheck({ sig, keys, state: "failed", verdict: null }); return null; }
        setCheck({ sig, keys, state: "done", verdict: json.verdict });
        return json.verdict;
      } catch {
        setCheck({ sig, keys, state: "failed", verdict: null });
        return null;
      }
    })();
    inflight.current = { sig, promise };
    return promise;
  }

  const blockedKeys = check?.state === "done" && check.verdict?.action === "block" ? check.verdict.badImages.map((i) => check.keys[i]) : [];
  const blocked = photos.some((p) => blockedKeys.includes(p.key));

  async function pick(files: FileList | null) {
    if (!files?.length) return;
    setPhotoNote("");
    const chosen = Array.from(files);
    const problem = photoSelectionError(photos.length, chosen);
    if (problem) { setPhotoNote(problem); return; }
    setPicking(true);
    const added: PickedPhoto[] = [];
    for (const original of chosen) {
      const file = await resizeImage(original);
      added.push({ key: crypto.randomUUID(), file, url: URL.createObjectURL(file) });
    }
    setPhotos((cur) => [...cur, ...added]);
    setPicking(false);
    void runCheck([...photos, ...added]);
  }

  function removePhoto(key: string) {
    setPhotos((cur) => {
      cur.filter((p) => p.key === key).forEach((p) => URL.revokeObjectURL(p.url));
      return cur.filter((p) => p.key !== key);
    });
  }

  function makeMain(key: string) {
    setPhotos((cur) => {
      const chosen = cur.find((p) => p.key === key);
      return chosen ? [chosen, ...cur.filter((p) => p.key !== key)] : cur;
    });
  }

  async function publish(e: MouseEvent<HTMLButtonElement>) {
    // A tap that moved us to this step must not also press "publish" (the buttons share a spot).
    if (Date.now() - stepChangedAt.current < 700 || busy) return;
    const form = e.currentTarget.form;
    if (!form) return;

    if (!createWithPhotos) { form.requestSubmit(); return; }

    const bad = steps.findIndex((_, i) => !valid(i, false));
    if (bad >= 0) { go(bad); requestAnimationFrame(() => valid(bad)); return; }

    setBusy(true);
    setError("");
    let verdict: PhotoVerdict | null = null;
    if (aiEnabled && photos.length > 0) {
      setProgress("AI ამოწმებს ფოტოებს…");
      verdict = await runCheck(photos);
      if (verdict?.action === "block") {
        setBusy(false); setProgress("");
        setError(verdict.message);
        go(steps.length);
        return;
      }
    }
    setProgress("განცხადება ქვეყნდება…");
    const data = new FormData(form);
    const result = await createWithPhotos(data);
    if (!result.ok) { setBusy(false); setProgress(""); setError(result.message); return; }

    let failed = false;
    const uploaded: string[] = [];
    if (photos.length) {
      const supabase = createSupabaseBrowserClient();
      if (!supabase) failed = true;
      else {
        for (let i = 0; i < photos.length; i++) {
          setProgress(`ფოტო იტვირთება: ${i + 1} / ${photos.length}`);
          try { uploaded.push((await uploadListingPhoto(supabase, result.id, photos[i].file, i)).path); }
          catch (err) { console.error("Photo upload failed:", err instanceof Error ? err.message : "unknown"); failed = true; break; }
        }
      }
      if (failed) {
        // The listing was asked for together with its photos: do not leave it published without them.
        // Files go first, because the storage rules look up the listing that owns them.
        setProgress("ფოტოები ვერ აიტვირთა, განცხადება უქმდება…");
        let removed = false;
        try {
          if (supabase) {
            if (uploaded.length) await supabase.storage.from("listing-images").remove(uploaded);
            const { error: deleteError } = await supabase.from("listings").delete().eq("id", result.id);
            removed = !deleteError;
          }
        } catch { /* handled below */ }
        setBusy(false); setProgress("");
        if (removed) {
          setError("ფოტოები ვერ აიტვირთა, ამიტომ განცხადება არ გამოქვეყნდა. შენი ტექსტი და ფოტოები ფორმაში დარჩა, სცადე თავიდან.");
          return;
        }
        // Could not undo: send the owner to the edit page, where the photos can be added again.
        trackEvent("listing_created", { listing_type: String(data.get("type") ?? ""), category: String(data.get("category") ?? ""), photo_count: uploaded.length });
        router.push(`${routes.editListing(result.id)}?created=1&photos=failed`);
        return;
      }
    }
    trackEvent("listing_created", { listing_type: String(data.get("type") ?? ""), category: String(data.get("category") ?? ""), photo_count: uploaded.length });
    if (verdict?.flag) {
      // Only a note for the moderators; the listing stays as it is.
      try { await createSupabaseBrowserClient()?.rpc("ai_flag_listing", { p_listing_id: result.id, p_reason: verdict.flag.reason, p_details: verdict.flag.details }); } catch { /* the listing is already published */ }
    }
    router.push(failed ? `${routes.editListing(result.id)}?created=1&photos=failed` : routes.listing(result.id));
  }

  return (
    <div ref={rootRef} onKeyDown={onKeyDown} className="scroll-mt-40 sm:col-span-2">
      {enhanced && (
        <ol className="mb-8 grid gap-2" style={{ gridTemplateColumns: `repeat(${total}, minmax(0, 1fr))` }} aria-label="ნაბიჯები">
          {names.map((name, i) => (
            <li key={name} aria-current={i === step ? "step" : undefined}>
              <div className={clsx("h-1.5 rounded-full transition-colors", i <= step ? "bg-saperavi" : "bg-line")} />
              <div className={clsx("mt-2 hidden items-center gap-1.5 text-[13px] font-semibold sm:flex", i === step ? "text-ink" : "text-muted")}>
                {i < step ? <Check className="size-3.5 text-saperavi" aria-hidden="true" /> : <span className="tabular-nums">{i + 1}</span>}
                <span className="truncate">{name}</span>
              </div>
            </li>
          ))}
        </ol>
      )}
      {enhanced && (
        <p className="-mt-5 mb-8 text-[13px] font-semibold text-ink sm:hidden">
          <span className="tabular-nums text-slate">{step + 1} / {total}</span> · {names[step]}
        </p>
      )}

      {aiNotice && step === 1 && (
        <p className="mb-5 rounded-xl bg-saperavi-tint px-4 py-3 text-[14px] leading-relaxed text-ink" role="status">✨ AI-ის შეთავაზება ჩაიწერა ფორმაში. გადაამოწმე და საჭიროებისამებრ შეასწორე.</p>
      )}

      {steps.map((s, i) => (
        <div
          key={s.short}
          ref={(el) => { panels.current[i] = el; }}
          hidden={enhanced && i !== step}
          className={clsx(!enhanced && i > 0 && "mt-10 border-t border-line pt-8")}
        >
          <h2 className="type-heading text-xl text-ink sm:text-2xl">{s.title}</h2>
          <p className="mt-1.5 text-[14.5px] leading-relaxed text-slate">{s.lead}</p>
          <div className="mt-6 grid gap-5 sm:grid-cols-2">{s.node}</div>
        </div>
      ))}

      {withPhotos && (
        <div hidden={step !== steps.length}>
          <h2 className="type-heading text-xl text-ink sm:text-2xl">დაამატე ფოტოები</h2>
          <p className="mt-1.5 text-[14.5px] leading-relaxed text-slate">ფოტოიანი განცხადება ბევრად უფრო ხშირად იპოვნება. შეგიძლია გამოტოვო და მოგვიანებით დაამატო.</p>

          <div className="mt-6">
            {photos.length > 0 && (
              <ul className="mb-3 grid grid-cols-2 gap-3 sm:grid-cols-3">
                {photos.map((p, i) => (
                  <li key={p.key} className={clsx("relative aspect-[4/3] overflow-hidden rounded-[22px] bg-mist", blockedKeys.includes(p.key) && "ring-4 ring-danger")}>
                    {blockedKeys.includes(p.key) && <span className="absolute inset-x-2 top-1/2 -translate-y-1/2 rounded-lg bg-danger px-2 py-1.5 text-center text-xs font-semibold text-white">{check?.verdict?.blockKind === "mismatch" ? "ფოტო არ ემთხვევა აღწერას" : "გამოქვეყნება დაუშვებელია"}</span>}
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={p.url} alt={`არჩეული ფოტო ${i + 1}`} className="size-full object-cover" />
                    {i === 0
                      ? <span className="absolute left-2 top-2 rounded-full bg-saperavi px-2.5 py-1 text-xs font-semibold text-white">მთავარი</span>
                      : <button type="button" disabled={busy} onClick={() => makeMain(p.key)} className="absolute bottom-2 left-2 rounded-full bg-white/95 px-2.5 py-1 text-xs font-semibold text-ink shadow hover:bg-white disabled:opacity-50">მთავარად არჩევა</button>}
                    <button type="button" disabled={busy} onClick={() => removePhoto(p.key)} aria-label="ფოტოს წაშლა" className="absolute right-2 top-2 grid size-9 place-items-center rounded-full bg-white/95 text-sell shadow hover:bg-white disabled:opacity-50">
                      <Trash2 className="size-4" aria-hidden="true" />
                    </button>
                  </li>
                ))}
              </ul>
            )}

            {photos.length < MAX_PHOTOS && (
              <label className={clsx(
                "flex cursor-pointer flex-col items-center gap-2 rounded-[var(--radius-card)] border border-dashed border-line-strong px-6 text-center transition-colors hover:border-saperavi hover:bg-saperavi-tint/50 focus-within:border-saperavi",
                photos.length ? "py-6" : "py-12",
                (busy || picking) && "pointer-events-none opacity-60",
              )}>
                {picking ? <LoaderCircle className="size-7 animate-spin text-saperavi" aria-hidden="true" /> : <ImagePlus className="size-7 text-saperavi" aria-hidden="true" />}
                <span className="text-[15px] font-semibold text-ink">{photos.length ? "კიდევ ფოტოს დამატება" : "აირჩიე ფოტოები"}</span>
                <span className="text-[13px] text-slate">JPG, PNG ან WebP · მაქსიმუმ {MAX_PHOTOS} ფოტო · პირველი ფოტო მთავარია</span>
                <input type="file" accept="image/jpeg,image/png,image/webp" multiple className="sr-only" disabled={busy || picking} onChange={(e) => { void pick(e.currentTarget.files); e.currentTarget.value = ""; }} />
              </label>
            )}
            {photoNote && <p className="mt-3 rounded-[20px] surface-tint px-4 py-3 text-sm text-ink-soft" role="status">{photoNote}</p>}
            {aiEnabled && photos.length > 0 && check && (
              <div className="mt-3" role="status" aria-live="polite">
                {check.state === "running" && <p className="inline-flex items-center gap-2 text-sm text-slate"><LoaderCircle className="size-4 animate-spin" aria-hidden="true" />AI ამოწმებს ფოტოებს…</p>}
                {check.state === "done" && check.verdict?.action === "ok" && <p className="inline-flex items-center gap-2 text-sm text-saperavi"><ShieldCheck className="size-4" aria-hidden="true" />ფოტოები შემოწმებულია</p>}
                {check.state === "done" && check.verdict?.action === "warn" && <p className="flex items-start gap-2 rounded-xl bg-mist px-4 py-3 text-sm text-ink-soft"><TriangleAlert className="mt-0.5 size-4 shrink-0" aria-hidden="true" /><span>{check.verdict.message} შეგიძლია გააგრძელო, თუ ყველაფერი სწორია.</span></p>}
                {blocked && check.verdict && <p className="flex items-start gap-2 rounded-xl bg-danger-tint px-4 py-3 text-sm font-medium text-danger"><TriangleAlert className="mt-0.5 size-4 shrink-0" aria-hidden="true" /><span>{check.verdict.message} {check.verdict.blockKind === "mismatch" ? "წაშალე მონიშნული ფოტო ან შეასწორე სათაური და აღწერა (უკან დაბრუნებით), რომ გააგრძელო." : "წაშალე მონიშნული ფოტო, რომ გააგრძელო."}</span></p>}
              </div>
            )}
          </div>

          {aiEnabled && photos.length > 0 && !busy && (
            <AiAssistPanel photos={photos} categoryNames={categoryNames ?? {}} onApplied={() => { setAiNotice(true); go(1); }} />
          )}
        </div>
      )}

      {error && <p className="mt-6 rounded-xl bg-sell/10 px-4 py-3 text-sm text-sell" role="alert">{error}</p>}
      {busy && <p className="mt-6 text-sm text-slate" role="status">{progress}</p>}

      <div className="mt-8 flex flex-wrap items-center gap-3 border-t border-line pt-6">
        {enhanced && step > 0 && (
          <button type="button" disabled={busy} onClick={() => go(step - 1)} className={buttonClasses({ variant: "secondary" })}>
            <ArrowLeft className="size-4" aria-hidden="true" /> უკან
          </button>
        )}
        {enhanced && step < last ? (
          <button key="next" type="button" onClick={next} className={clsx(buttonClasses({ variant: "primary" }), "ml-auto")}>
            {step === steps.length - 1 && withPhotos ? "ფოტოების დამატება" : "შემდეგი"} <ArrowRight className="size-4" aria-hidden="true" />
          </button>
        ) : (
          <button key="publish" type={enhanced ? "button" : "submit"} disabled={busy || blocked || check?.state === "running"} onClick={enhanced ? publish : undefined} className={clsx(buttonClasses({ variant: "primary" }), "ml-auto disabled:opacity-70")}>
            {busy && <LoaderCircle className="size-4 animate-spin" aria-hidden="true" />}
            {busy ? "ქვეყნდება…" : photos.length === 0 && withPhotos ? "გამოქვეყნება ფოტოს გარეშე" : submitLabel}
          </button>
        )}
      </div>
    </div>
  );
}
