import Link from "next/link";
import { CheckCircle2, Gift, Handshake } from "lucide-react";
import { acceptDeal, cancelDeal, completeDeal, proposeDeal, rateDeal } from "@/app/messages/deal-actions";
import { ConfirmButton } from "@/components/ui/ConfirmButton";
import { buttonClasses } from "@/components/ui/Button";
import { routes } from "@/lib/routes";
import { Select } from "@/components/ui/Select";

export type DealStatus = "proposed" | "accepted" | "completed" | "cancelled";

interface DealPanelProps {
  conversationId: string;
  returnTo?: string;
  role: "giver" | "taker";
  listing: { id: string; title: string; type: string; status: string };
  deal: { id?: string; status: DealStatus; rated?: boolean; offeredListing: { id: string; title: string } | null } | null;
  /** The taker's own active listings that can be offered in an exchange. */
  offerable: Array<{ id: string; title: string }>;
}

const box = "mb-3 rounded-2xl bg-saperavi-tint p-4 ring-1 ring-saperavi/20";
const select = "h-11 w-full rounded-[var(--radius-control)] bg-paper px-3 text-sm text-ink outline-none ring-1 ring-line hover:ring-line-strong focus:ring-2 focus:ring-saperavi";

function Hidden({ id, back }: { id: string; back?: string }) {
  return <><input type="hidden" name="conversationId" value={id} />{back && <input type="hidden" name="returnTo" value={back} />}</>;
}

/** The step-by-step exchange / giveaway controls shown above the chat. */
export function DealPanel({ conversationId, returnTo, role, listing, deal, offerable }: DealPanelProps) {
  const isFree = listing.type === "free";
  const status = deal?.status;

  if (status === "completed") {
    return (
      <div className={box}>
        <p className="flex items-center gap-2 text-sm font-semibold text-ink"><CheckCircle2 className="size-5 text-free" aria-hidden="true" />{isFree ? "ნივთი გადაცემულია" : "გაცვლა შედგა"}. მადლობა!</p>
        {deal?.id && !deal.rated && (
          <form action={rateDeal} className="mt-3 grid gap-3">
            <Hidden id={conversationId} back={returnTo} />
            <input type="hidden" name="dealId" value={deal.id} />
            <fieldset>
              <legend className="mb-1.5 text-[13px] font-semibold text-ink-soft">შეაფასე მეორე მხარე</legend>
              <div className="flex flex-wrap gap-3">
                {[1, 2, 3, 4, 5].map((n) => (
                  <label key={n} className="flex items-center gap-1 text-sm text-ink"><input type="radio" name="stars" value={n} required defaultChecked={n === 5} />{"★".repeat(n)}</label>
                ))}
              </div>
            </fieldset>
            <textarea name="comment" maxLength={500} placeholder="კომენტარი (არასავალდებულო)" className="h-16 rounded-[var(--radius-control)] bg-paper p-2 text-sm ring-1 ring-line-strong" />
            <button type="submit" className={`${buttonClasses({ variant: "primary" })} w-fit`}>შეფასების გაგზავნა</button>
          </form>
        )}
        {deal?.rated && <p className="mt-2 text-xs text-slate">შეფასება გაგზავნილია. გმადლობთ!</p>}
      </div>
    );
  }

  if (status === "accepted") {
    return (
      <div className={box}>
        <p className="flex items-center gap-2 text-sm font-semibold text-ink"><Handshake className="size-5 text-saperavi" aria-hidden="true" />
          {role === "giver" ? "ნივთი დაჯავშნილია ამ მომხმარებლისთვის." : "ნივთი დაჯავშნილია შენთვის."}</p>
        {deal?.offeredListing && <p className="mt-1 text-sm text-slate">სანაცვლოდ: <Link className="font-semibold text-ink underline underline-offset-4" href={routes.listing(deal.offeredListing.id)}>{deal.offeredListing.title}</Link></p>}
        <p className="mt-1 text-xs text-slate">შეთანხმდით შეხვედრის დროსა და ადგილზე ქვემოთ ჩატში.</p>
        <div className="mt-3 flex flex-wrap gap-2">
          {role === "giver" && (
            <form action={completeDeal}><Hidden id={conversationId} back={returnTo} /><button type="submit" className={buttonClasses({ variant: "primary" })}>{isFree ? "გადავეცი ნივთი" : "გაცვლა შედგა"}</button></form>
          )}
          <form action={cancelDeal}><Hidden id={conversationId} back={returnTo} /><ConfirmButton confirmMessage="გავაუქმოთ შეთანხმება? ნივთი ისევ გახდება ხელმისაწვდომი." className={`${buttonClasses({ variant: "secondary" })} glass-btn-red`}>გაუქმება</ConfirmButton></form>
        </div>
      </div>
    );
  }

  if (status === "proposed") {
    return (
      <div className={box}>
        {role === "giver" ? (
          <>
            <p className="flex items-center gap-2 text-sm font-semibold text-ink"><Gift className="size-5 text-saperavi" aria-hidden="true" />{isFree ? "ამ მომხმარებელს ნივთი უნდა." : "გთავაზობენ გაცვლას."}</p>
            {deal?.offeredListing && <p className="mt-1 text-sm text-slate">შემოთავაზებულია: <Link className="font-semibold text-ink underline underline-offset-4" href={routes.listing(deal.offeredListing.id)}>{deal.offeredListing.title}</Link></p>}
            <div className="mt-3 flex flex-wrap gap-2">
              <form action={acceptDeal}><Hidden id={conversationId} back={returnTo} /><button type="submit" className={buttonClasses({ variant: "primary" })}>{isFree ? "დავუჯავშნო ამ მომხმარებელს" : "მივიღო და დავჯავშნო"}</button></form>
              <form action={cancelDeal}><Hidden id={conversationId} back={returnTo} /><button type="submit" className={`${buttonClasses({ variant: "secondary" })} glass-btn-red`}>უარყოფა</button></form>
            </div>
          </>
        ) : (
          <>
            <p className="text-sm font-semibold text-ink">მოთხოვნა გაგზავნილია. ველოდებით გამცემის პასუხს.</p>
            <form action={cancelDeal} className="mt-3"><Hidden id={conversationId} back={returnTo} /><button type="submit" className={`${buttonClasses({ variant: "secondary" })} glass-btn-red`}>მოთხოვნის გაუქმება</button></form>
          </>
        )}
      </div>
    );
  }

  // No open deal (never started, or cancelled earlier).
  if (role === "giver") return null;
  if (listing.status !== "active") {
    return <div className={box}><p className="text-sm text-slate">ეს ნივთი ახლა ხელმისაწვდომი არ არის ({listing.status === "reserved" ? "დაჯავშნილია" : "დასრულებულია"}).</p></div>;
  }
  if (listing.type !== "free" && listing.type !== "exchange") return null;

  return (
    <div className={box}>
      {isFree ? (
        <form action={proposeDeal} className="flex flex-wrap items-center gap-3">
          <Hidden id={conversationId} back={returnTo} />
          <p className="text-sm text-ink">გინდა ეს ნივთი? გამცემს ოფიციალურად შეატყობინე.</p>
          <button type="submit" className={buttonClasses({ variant: "primary" })}>მინდა ეს ნივთი</button>
        </form>
      ) : offerable.length ? (
        <form action={proposeDeal} className="grid gap-3 sm:grid-cols-[1fr_auto] sm:items-end">
          <Hidden id={conversationId} back={returnTo} />
          <label><span className="mb-1.5 block text-[13px] font-semibold text-ink-soft">რას სთავაზობ სანაცვლოდ?</span>
            <Select name="offeredListingId" required className={select} defaultValue="">
              <option value="" disabled>აირჩიე შენი განცხადება</option>
              {offerable.map((o) => <option key={o.id} value={o.id}>{o.title}</option>)}
            </Select>
          </label>
          <button type="submit" className={buttonClasses({ variant: "primary" })}>შევთავაზო გაცვლა</button>
        </form>
      ) : (
        <p className="text-sm text-ink">გაცვლის შესათავაზებლად ჯერ დაამატე საკუთარი განცხადება. <Link href={routes.newListing} className="font-semibold underline underline-offset-4">განცხადების დამატება</Link></p>
      )}
    </div>
  );
}
