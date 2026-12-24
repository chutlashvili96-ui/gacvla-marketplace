"use client";

import { Pin, PinOff } from "lucide-react";
import { setListingPin } from "@/app/admin/listings/actions";

/** Admin-only strip under a listing card (shown via html[data-admin]; the server action re-checks the role). */
export function CardPinControls({ listingId, pinned }: { listingId: string; pinned: boolean }) {
  return (
    <form
      action={setListingPin}
      onSubmit={(e) => {
        const input = e.currentTarget.elements.namedItem("returnTo") as HTMLInputElement | null;
        if (input) input.value = window.location.pathname + window.location.search;
      }}
      className="admin-only items-center gap-2 border-t border-line px-4 py-2 sm:px-5"
    >
      <input type="hidden" name="listingId" value={listingId} />
      <input type="hidden" name="returnTo" value="" />
      <select name="days" defaultValue="7" aria-label="ვადა" className="h-8 rounded-lg bg-paper px-2 text-[12.5px] text-ink ring-1 ring-line-strong">
        <option value="7">7 დღე</option>
        <option value="14">14 დღე</option>
        <option value="30">30 დღე</option>
        <option value="60">60 დღე</option>
      </select>
      <button type="submit" className="glass-btn inline-flex h-8 items-center gap-1 rounded-full px-3 text-[12.5px] font-semibold">
        <Pin className="size-3.5" aria-hidden="true" />{pinned ? "განახლება" : "აპინვა"}
      </button>
      {pinned && (
        <button type="submit" name="unpin" value="1" className="glass-btn glass-btn-red inline-flex h-8 items-center gap-1 rounded-full px-3 text-[12.5px] font-semibold">
          <PinOff className="size-3.5" aria-hidden="true" />მოხსნა
        </button>
      )}
    </form>
  );
}
