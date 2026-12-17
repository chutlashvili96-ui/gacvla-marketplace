import { Pin, PinOff } from "lucide-react";
import { setListingPin } from "@/app/admin/listings/actions";

const dateFmt = new Intl.DateTimeFormat("ka-GE", { day: "numeric", month: "long", hour: "2-digit", minute: "2-digit", timeZone: "Asia/Tbilisi" });

/** Admin only: pin a listing to the featured places for some days, or take the pin off. */
export function ListingPinControls({ listingId, pinnedUntil }: { listingId: string; pinnedUntil?: string }) {
  return (
    <div className="rounded-xl bg-paper p-4 ring-1 ring-line">
      <p className="flex items-center gap-2 text-sm font-semibold text-ink">
        <Pin className="size-4 text-saperavi" aria-hidden="true" />
        {pinnedUntil ? `გამორჩეულია ${dateFmt.format(new Date(pinnedUntil))}-მდე` : "გამორჩეულად მონიშვნა"}
      </p>
      <form action={setListingPin} className="mt-3 flex flex-wrap items-center gap-2">
        <input type="hidden" name="listingId" value={listingId} />
        <label className="sr-only" htmlFor={`pin-days-${listingId}`}>ვადა</label>
        <select id={`pin-days-${listingId}`} name="days" defaultValue="7" className="h-9 rounded-lg bg-paper px-2 text-sm text-ink ring-1 ring-line-strong">
          <option value="7">7 დღე</option>
          <option value="14">14 დღე</option>
          <option value="30">30 დღე</option>
          <option value="60">60 დღე</option>
        </select>
        <button type="submit" className="inline-flex h-9 items-center rounded-full bg-ink px-3 text-[13px] font-semibold text-white hover:bg-ink-soft">
          {pinnedUntil ? "ვადის განახლება" : "აპინვა"}
        </button>
        {pinnedUntil && (
          <button type="submit" name="unpin" value="1" className="inline-flex h-9 items-center gap-1 rounded-full px-3 text-[13px] font-semibold text-sell ring-1 ring-sell/40 hover:bg-sell-tint">
            <PinOff className="size-3.5" aria-hidden="true" />
            მოხსნა
          </button>
        )}
      </form>
    </div>
  );
}
