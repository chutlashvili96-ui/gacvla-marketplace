import { changeListingStatus } from "@/app/listings/actions";
import type { ListingStatus, ListingType } from "@/lib/types";
import { ConfirmButton } from "@/components/ui/ConfirmButton";

/** What "finished" means for each listing type. */
export const doneLabel: Record<ListingType, string> = {
  sell: "გაყიდულია",
  exchange: "გაცვლილია",
  free: "გაჩუქებულია",
  wanted: "ნაპოვნია",
};

export const statusLabel = (status: ListingStatus, type: ListingType) => ({
  draft: "შავი ვარიანტი",
  active: "აქტიურია",
  reserved: "დაჯავშნილია",
  sold: doneLabel[type],
  expired: "ვადა გაუვიდა",
  removed: "წაშლილია",
})[status];

interface Props {
  listingId: string;
  type: ListingType;
  status: ListingStatus;
  removedByAdmin?: boolean;
  /** Where to come back to after the action. */
  returnTo: string;
  asAdmin?: boolean;
  compact?: boolean;
}

function StatusButton({ listingId, status, returnTo, asAdmin, label, tone, confirm }: {
  listingId: string; status: string; returnTo: string; asAdmin?: boolean; label: string;
  tone: "primary" | "neutral" | "danger"; confirm?: string;
}) {
  const toneClass = tone === "primary"
    ? "bg-ink text-white hover:bg-ink-soft"
    : tone === "danger"
      ? "text-sell ring-1 ring-sell/40 hover:bg-sell-tint"
      : "bg-paper text-ink ring-1 ring-line-strong hover:bg-mist";
  return (
    <form action={changeListingStatus}>
      <input type="hidden" name="listingId" value={listingId} />
      <input type="hidden" name="status" value={status} />
      <input type="hidden" name="returnTo" value={returnTo} />
      {asAdmin && <input type="hidden" name="asAdmin" value="1" />}
      <ConfirmButton
        confirmMessage={confirm}
        className={`inline-flex h-9 items-center justify-center rounded-full px-3 text-[13px] font-semibold transition-colors ${toneClass}`}
      >
        {label}
      </ConfirmButton>
    </form>
  );
}

/** Buttons for the owner (or an admin) to finish, remove or reactivate a listing. */
export function ListingStatusControls({ listingId, type, status, removedByAdmin, returnTo, asAdmin, compact }: Props) {
  if (!asAdmin && removedByAdmin) {
    return <p className="text-[13px] text-slate">განცხადება ადმინისტრატორმა წაშალა. კითხვის შემთხვევაში დაგვიკავშირდი.</p>;
  }
  if (status === "reserved") {
    return <p className="text-[13px] text-slate">განცხადება დაჯავშნილია — სტატუსის შეცვლა ახლა შეუძლებელია.</p>;
  }
  const common = { listingId, returnTo, asAdmin };
  return (
    <div className={`flex flex-wrap gap-2 ${compact ? "" : "pt-1"}`}>
      {status === "active" && <StatusButton {...common} status="sold" label={`✓ ${doneLabel[type]}`} tone="primary" />}
      {status !== "active" && <StatusButton {...common} status="active" label={status === "sold" ? "ხელახლა გააქტიურება" : status === "expired" ? "ვადის განახლება" : "აღდგენა"} tone="neutral" />}
      {status !== "removed" && <StatusButton {...common} status="removed" label={asAdmin ? "წაშლა (ადმინი)" : "წაშლა"} tone="danger" confirm={asAdmin ? "ნამდვილად გინდა განცხადების წაშლა?" : "ნამდვილად გინდა განცხადების წაშლა? ის შენი კაბინეტიდან გაქრება და უკან ვეღარ აღადგენ."} />}
    </div>
  );
}
