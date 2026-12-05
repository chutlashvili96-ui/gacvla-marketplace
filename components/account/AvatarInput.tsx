"use client";

import { useState } from "react";
import { resizeImage } from "@/lib/image-resize";

/** File picker that shrinks the chosen photo (any size, also iPhone HEIC) to a 512 px JPEG before it is uploaded. */
export function AvatarInput() {
  const [busy, setBusy] = useState(false);
  const [info, setInfo] = useState("");
  return (
    <>
      <input
        type="file"
        name="avatar"
        accept="image/*"
        className="text-sm"
        disabled={busy}
        onChange={async (event) => {
          const input = event.currentTarget;
          const file = input.files?.[0];
          if (!file) return;
          setBusy(true);
          setInfo("სურათი მზადდება…");
          try {
            const small = await resizeImage(file, 512, 0.85);
            const transfer = new DataTransfer();
            transfer.items.add(small);
            input.files = transfer.files;
            setInfo(`მზადაა: ${small.name} (${Math.max(1, Math.round(small.size / 1024))} კბ). დააჭირე „სურათის ატვირთვა“.`);
          } catch {
            setInfo("სურათის დამუშავება ვერ მოხერხდა. სცადე სხვა ფოტო.");
          } finally {
            setBusy(false);
          }
        }}
      />
      {info && <p className="text-xs text-slate" role="status">{info}</p>}
    </>
  );
}
