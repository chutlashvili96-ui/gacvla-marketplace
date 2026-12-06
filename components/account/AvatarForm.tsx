"use client";

import { useRef, useState, useTransition } from "react";
import { updateAvatar } from "@/app/account/actions";
import { Avatar } from "@/components/ui/Avatar";
import { resizeImage } from "@/lib/image-resize";

const button = "inline-flex h-9 items-center justify-center rounded-[var(--radius-control)] px-4 text-[13px] font-semibold text-ink ring-1 ring-line-strong hover:bg-mist disabled:opacity-60";

/**
 * Profile picture form. The photo is shrunk to a 512 px JPEG in the browser when the button is pressed
 * (any size, also iPhone HEIC), then sent to the server action.
 */
export function AvatarForm({ name, url }: { name: string; url: string | null }) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [picked, setPicked] = useState("");
  const [message, setMessage] = useState("");
  const [pending, startTransition] = useTransition();

  function upload() {
    const file = inputRef.current?.files?.[0];
    if (!file) {
      setMessage("ჯერ დააჭირე „აირჩიე ფოტო“ და მონიშნე სურათი.");
      return;
    }
    setMessage("იტვირთება…");
    startTransition(async () => {
      const small = await resizeImage(file, 512, 0.85);
      const data = new FormData();
      data.set("avatar", small, small.name || "avatar.jpg");
      await updateAvatar(data);
    });
  }

  function remove() {
    startTransition(async () => {
      const data = new FormData();
      data.set("remove", "1");
      await updateAvatar(data);
    });
  }

  return (
    <div className="mt-6 flex max-w-xl flex-wrap items-center gap-4 rounded-2xl p-5 ring-1 ring-line sm:p-7">
      <Avatar name={name} url={url} className="size-20 text-3xl" />
      <div className="grid min-w-0 flex-1 gap-2">
        <input ref={inputRef} id="avatar-file" type="file" accept="image/*" className="sr-only"
          onChange={(e) => { setPicked(e.currentTarget.files?.[0]?.name ?? ""); setMessage(""); }} />
        <div className="flex flex-wrap items-center gap-3">
          <label htmlFor="avatar-file" className={`${button} cursor-pointer`}>აირჩიე ფოტო</label>
          <span className="min-w-0 truncate text-sm text-slate">{picked || "ფოტო ჯერ არ არის არჩეული"}</span>
        </div>
        <p className="text-[12.5px] text-muted">ნებისმიერი ზომის ფოტო გამოდგება — ავტომატურად დაპატარავდება.</p>
        <div className="flex flex-wrap items-center gap-3">
          <button type="button" onClick={upload} disabled={pending} className={button}>{pending ? "იტვირთება…" : "სურათის ატვირთვა"}</button>
          {url && <button type="button" onClick={remove} disabled={pending} className="text-sm font-semibold text-slate underline underline-offset-4">წაშლა</button>}
        </div>
        {message && <p className="text-sm text-slate" role="status">{message}</p>}
      </div>
    </div>
  );
}
