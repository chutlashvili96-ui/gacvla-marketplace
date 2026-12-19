"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { LocateFixed } from "lucide-react";
import { nearbyRadii } from "@/lib/geo";
import { Select } from "@/components/ui/Select";

/** Asks for the visitor's location (only when they press the button) and opens the nearby results. */
export function NearMe({ initialRadius = 5, compact = false, category }: { initialRadius?: number; compact?: boolean; category?: string }) {
  const router = useRouter();
  const [radius, setRadius] = useState(initialRadius);
  const [state, setState] = useState<"idle" | "locating" | "denied" | "unsupported">("idle");

  function go() {
    if (!navigator.geolocation) { setState("unsupported"); return; }
    setState("locating");
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        // Rounded to ~100 m and only placed in the URL; the server does not store it.
        const lat = pos.coords.latitude.toFixed(3);
        const lng = pos.coords.longitude.toFixed(3);
        router.push(`/near?lat=${lat}&lng=${lng}&r=${radius}${category ? `&category=${encodeURIComponent(category)}` : ""}`);
      },
      () => setState("denied"),
      { enableHighAccuracy: false, timeout: 10000, maximumAge: 60000 },
    );
  }

  return (
    <div className={compact ? "" : "rounded-[var(--radius-card)] bg-paper p-5 ring-1 ring-line sm:p-6"}>
      <div className="flex flex-wrap items-end gap-3">
        <label className="grid gap-1.5">
          <span className="text-[13px] font-semibold text-ink-soft">რადიუსი</span>
          <div className="w-28" onChange={(e) => setRadius(Number((e.nativeEvent.target as HTMLSelectElement).value))}><Select name="radius" defaultValue={String(radius)} className="h-11 w-full rounded-full bg-paper px-4 text-left text-sm font-medium text-ink ring-1 ring-line hover:ring-line-strong">
            {nearbyRadii.map((r) => <option key={r} value={r}>{r} კმ</option>)}
          </Select></div>
        </label>
        <button type="button" onClick={go} disabled={state === "locating"} className="inline-flex h-11 items-center gap-2 rounded-full bg-graphite px-5 text-sm font-semibold text-white transition-colors hover:bg-saperavi-deep disabled:opacity-60">
          <LocateFixed className="size-4" aria-hidden="true" /> {state === "locating" ? "მდებარეობა მოწმდება…" : "მაჩვენე ჩემ გარშემო"}
        </button>
      </div>
      <p className="mt-2 text-xs text-muted">ბრაუზერი მდებარეობის გამოყენებაზე თანხმობას გკითხავს. მდებარეობა საიტზე არ ინახება.</p>
      {state === "denied" && <p className="mt-2 text-sm text-slate" role="status">მდებარეობაზე წვდომა არ მოგვცე. ბრაუზერის პარამეტრებში ჩართე ან აირჩიე უბანი ქვემოთ.</p>}
      {state === "unsupported" && <p className="mt-2 text-sm text-slate" role="status">ამ ბრაუზერს მდებარეობის განსაზღვრა არ შეუძლია.</p>}
    </div>
  );
}
