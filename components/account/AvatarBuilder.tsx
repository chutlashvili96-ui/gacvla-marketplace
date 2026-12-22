"use client";

import { useState, useTransition } from "react";
import { saveAvatarArt } from "@/app/account/actions";
import { AvatarArt } from "@/components/ui/AvatarArt";
import { AVATAR_KEYS, AVATAR_PARTS, defaultAvatar, encodeAvatar, parseAvatar, partSize, type AvatarConfig, type AvatarKey } from "@/lib/avatar-art";

/** Cartoon avatar maker: pick each part, see the animated preview, save. */
export function AvatarBuilder({ current }: { current: string | null }) {
  const [cfg, setCfg] = useState<AvatarConfig>(() => parseAvatar(current) ?? defaultAvatar);
  const [open, setOpen] = useState(false);
  const [pending, startTransition] = useTransition();
  const set = (k: AvatarKey, v: number) => setCfg((c) => ({ ...c, [k]: v }));
  const random = () => setCfg(Object.fromEntries(AVATAR_KEYS.map((k) => [k, Math.floor(Math.random() * partSize(k))])) as AvatarConfig);

  if (!open) {
    return (
      <button type="button" onClick={() => setOpen(true)} className="glass-btn glass-btn-white mt-4 inline-flex h-11 items-center rounded-full px-5 text-[14px] font-semibold">
        შექმენი შენი ავატარი
      </button>
    );
  }

  return (
    <div className="mt-4 max-w-xl rounded-[28px] p-5 surface sm:p-7">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h2 className="type-heading text-lg text-ink">შექმენი შენი ავატარი</h2>
          <p className="mt-1 text-[13px] text-muted">ანიმაციური პერსონაჟი ფოტოს ნაცვლად — აირჩიე ნაწილები და შეინახე.</p>
        </div>
        <button type="button" onClick={() => setOpen(false)} className="text-sm font-semibold text-slate underline underline-offset-4">დახურვა</button>
      </div>
      <div className="mt-4 flex flex-wrap items-start gap-5">
        <AvatarArt config={cfg} className="size-28" />
        <div className="grid min-w-0 flex-1 gap-3">
          {AVATAR_KEYS.map((k) => {
            const p = AVATAR_PARTS[k];
            const n = partSize(k);
            return (
              <div key={k} role="group" aria-label={p.label}>
                <p className="mb-1 text-[12px] font-semibold text-slate">{p.label}</p>
                <div className="flex flex-wrap gap-1.5">
                  {Array.from({ length: n }, (_, i) => {
                    const on = cfg[k] === i;
                    return "colors" in p ? (
                      <button key={i} type="button" onClick={() => set(k, i)} aria-label={`${p.label} ${i + 1}`} aria-pressed={on}
                        className={`size-7 rounded-full ring-2 ring-offset-2 ${on ? "ring-ink" : "ring-transparent"}`} style={{ backgroundColor: p.colors[i] }} />
                    ) : (
                      <button key={i} type="button" onClick={() => set(k, i)} aria-pressed={on}
                        className={`rounded-full px-3 py-1 text-[12.5px] font-semibold ${on ? "bg-ink text-white" : "bg-mist text-ink-soft hover:bg-line"}`}>{p.names[i]}</button>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      </div>
      <div className="mt-5 flex flex-wrap items-center gap-3">
        <button type="button" disabled={pending} onClick={() => startTransition(async () => { await saveAvatarArt(encodeAvatar(cfg)); })}
          className="inline-flex h-9 items-center rounded-full px-4 text-[13px] font-semibold glass-btn glass-btn-white disabled:opacity-60">{pending ? "ინახება…" : "ავატარის შენახვა"}</button>
        <button type="button" onClick={random} className="text-sm font-semibold text-slate underline underline-offset-4">შემთხვევითი</button>
      </div>
    </div>
  );
}
