import { ArrowLeftRight } from "lucide-react";
import { proposeExchange } from "@/app/messages/deal-actions";
import { ButtonLink } from "@/components/ui/Button";
import { getCurrentUser } from "@/lib/auth/session";
import { getUserListings } from "@/lib/data/listings";
import { routes } from "@/lib/routes";
import type { Listing } from "@/lib/types";

const field = "mt-1.5 block h-11 w-full min-w-0 truncate rounded-xl bg-white/10 px-3 text-[14px] text-white ring-1 ring-white/15 outline-none focus-visible:ring-2 focus-visible:ring-emerald";

/**
 * The exchange block of the home page: pick one of your items and one exchange listing, send the offer.
 * Without a user, an own listing or anything to swap for, one sentence and one button say what to do first.
 */
export async function ExchangeProposer({ targets }: { targets: Listing[] }) {
  const user = await getCurrentUser();
  const own = user && !user.isSuspended ? await getUserListings(user.id) : [];
  const others = targets.filter((l) => !user || l.ownerId !== user.id);

  if (!own.length || !others.length) {
    const [text, href, label] = !user
      ? ["გაცვლის შესათავაზებლად შედი ანგარიშში.", routes.loginThen(routes.home), "შესვლა"]
      : !own.length
        ? ["გაცვლის შესათავაზებლად ჯერ დაამატე შენი ნივთი.", routes.newListing, "განცხადების დამატება"]
        : ["ახლა გასაცვლელი ნივთი არავის დაუდია. იყავი პირველი.", routes.newListing, "განცხადების დამატება"];
    return (
      <div className="mt-6">
        <p className="text-[14.5px] text-white/70">{text}</p>
        <ButtonLink href={href} variant="inverse" size="md" className="mt-4">{label}</ButtonLink>
      </div>
    );
  }

  return (
    <form action={proposeExchange} className="mt-6">
      <div className="grid gap-3 sm:grid-cols-[1fr_auto_1fr] sm:items-end">
        <label className="block min-w-0">
          <span className="text-[12.5px] font-medium text-white/60">შენი ნივთი</span>
          <select name="offeredListingId" className={field} defaultValue={own[0].id}>
            {own.map((l) => <option key={l.id} value={l.id} className="text-ink">{l.title}</option>)}
          </select>
        </label>
        <ArrowLeftRight aria-hidden="true" className="mb-3 hidden size-5 text-emerald sm:block" />
        <label className="block min-w-0">
          <span className="text-[12.5px] font-medium text-white/60">სანაცვლოდ გინდა</span>
          <select name="targetListingId" className={field} defaultValue={others[0].id}>
            {others.map((l) => <option key={l.id} value={l.id} className="text-ink">{l.title}</option>)}
          </select>
        </label>
      </div>
      <button type="submit" className="mt-5 inline-flex h-11 items-center justify-center rounded-full bg-white px-5 text-sm font-semibold text-saperavi-deep transition-colors hover:bg-saperavi-tint">
        შესთავაზე გაცვლა
      </button>
    </form>
  );
}
