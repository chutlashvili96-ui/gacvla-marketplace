import Link from "next/link";
import { ArrowLeftRight, Plus } from "lucide-react";
import { ButtonLink } from "@/components/ui/Button";
import { ListingMedia } from "@/components/listings/ListingMedia";
import { routes } from "@/lib/routes";
import type { Listing } from "@/lib/types";

/** Exchange sketch with links only: the left box adds an item (or signs in first), the right one shows a real listing. */
export function ExchangeSketch({ example, signedIn = true }: { example?: Listing; signedIn?: boolean }) {
  const leftHref = signedIn ? routes.newListing : routes.loginThen(routes.newListing);
  return (
    <>
      <div className="mt-7 flex items-center gap-3 sm:gap-5">
        <Link href={leftHref} className="block flex-1 rounded-2xl bg-white/10 p-3 ring-1 ring-white/15 transition-colors hover:bg-white/15">
          <div className="grid h-14 place-items-center rounded-xl bg-white/15"><Plus className="size-5" aria-hidden="true" /></div>
          <p className="mt-2 text-[12.5px] font-medium">დაამატე შენი ნივთი</p>
        </Link>
        <span aria-hidden="true" className="grid size-11 shrink-0 place-items-center rounded-full bg-emerald text-graphite"><ArrowLeftRight className="size-5" /></span>
        {example ? (
          <Link href={routes.listing(example.id)} className="block min-w-0 flex-1 rounded-2xl bg-white p-3 text-ink transition-shadow hover:shadow-lift">
            <div className="h-14 overflow-hidden rounded-xl"><ListingMedia listing={example} alt="" className="h-full w-full !aspect-auto rounded-none" sizes="400px" /></div>
            <p className="mt-2 truncate text-[12.5px] font-medium">{example.title}</p>
          </Link>
        ) : (
          <Link href={`${routes.search}?type=exchange`} className="block flex-1 rounded-2xl bg-white p-3 text-ink transition-shadow hover:shadow-lift">
            <div className="h-14 rounded-xl bg-saperavi-tint" />
            <p className="mt-2 text-[12.5px] font-medium">მისი ნივთი</p>
          </Link>
        )}
      </div>
      <div className="mt-6 flex flex-wrap gap-2.5">
        <ButtonLink href={`${routes.search}?type=exchange`} variant="inverse" size="md">ნახე გასაცვლელი ნივთები</ButtonLink>
        <ButtonLink href={leftHref} variant="ghost" size="md" className="text-white hover:bg-white/10 hover:text-white">{signedIn ? "დაამატე გასაცვლელი" : "შედი და შესთავაზე"}</ButtonLink>
      </div>
    </>
  );
}
