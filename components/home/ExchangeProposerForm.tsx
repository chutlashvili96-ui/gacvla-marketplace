"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowLeftRight } from "lucide-react";
import { proposeExchange } from "@/app/messages/deal-actions";
import { ListingMedia } from "@/components/listings/ListingMedia";
import { routes } from "@/lib/routes";
import type { Listing } from "@/lib/types";

const selectClass = "mt-2 block w-full min-w-0 truncate rounded-lg px-2 py-1.5 text-[12.5px] font-medium outline-none focus-visible:ring-2 focus-visible:ring-emerald";

/** The exchange sketch made real: pick one of your items and an exchange listing, then send the offer. */
export function ExchangeProposerForm({ own, targets }: { own: Listing[]; targets: Listing[] }) {
  const [ownId, setOwnId] = useState(own[0].id);
  const [targetId, setTargetId] = useState(targets[0].id);
  const mine = own.find((l) => l.id === ownId) ?? own[0];
  const theirs = targets.find((l) => l.id === targetId) ?? targets[0];
  return (
    <form action={proposeExchange}>
      <input type="hidden" name="offeredListingId" value={mine.id} />
      <input type="hidden" name="targetListingId" value={theirs.id} />
      <div className="mt-7 flex items-center gap-3 sm:gap-5">
        <div className="min-w-0 flex-1 rounded-2xl bg-white/10 p-3 ring-1 ring-white/15">
          <div className="h-14 overflow-hidden rounded-xl"><ListingMedia listing={mine} alt="" className="h-full w-full !aspect-auto rounded-none" sizes="400px" /></div>
          <label className="sr-only" htmlFor="home-offer">შენი ნივთი</label>
          <select id="home-offer" value={ownId} onChange={(e) => setOwnId(e.target.value)} className={`${selectClass} bg-white/10 text-white ring-1 ring-white/15`}>
            {own.map((l) => <option key={l.id} value={l.id} className="text-ink">{l.title}</option>)}
          </select>
        </div>
        <span aria-hidden="true" className="grid size-11 shrink-0 place-items-center rounded-full bg-emerald text-graphite"><ArrowLeftRight className="size-5" /></span>
        <div className="min-w-0 flex-1 rounded-2xl bg-white p-3 text-ink">
          <Link href={routes.listing(theirs.id)} className="block h-14 overflow-hidden rounded-xl" aria-label={theirs.title}>
            <ListingMedia listing={theirs} alt="" className="h-full w-full !aspect-auto rounded-none" sizes="400px" />
          </Link>
          <label className="sr-only" htmlFor="home-target">მისი ნივთი</label>
          <select id="home-target" value={targetId} onChange={(e) => setTargetId(e.target.value)} className={`${selectClass} bg-mist text-ink`}>
            {targets.map((l) => <option key={l.id} value={l.id}>{l.title}</option>)}
          </select>
        </div>
      </div>
      <div className="mt-6 flex flex-wrap gap-2.5">
        <button type="submit" className="inline-flex h-11 items-center justify-center rounded-full bg-white px-5 text-sm font-semibold text-saperavi-deep transition-colors hover:bg-saperavi-tint">შესთავაზე გაცვლა</button>
        <Link href={`${routes.search}?type=exchange`} className="inline-flex h-11 items-center justify-center rounded-full px-5 text-sm font-semibold text-white transition-colors hover:bg-white/10">ყველა გასაცვლელი ნივთი</Link>
      </div>
    </form>
  );
}
