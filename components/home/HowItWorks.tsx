import Link from "next/link";
import { ArrowLeftRight, Gift, Plus, ShieldCheck, Star } from "lucide-react";
import { ButtonLink } from "@/components/ui/Button";
import { Container } from "@/components/ui/Container";
import { ListingMedia } from "@/components/listings/ListingMedia";
import { routes } from "@/lib/routes";
import type { Listing } from "@/lib/types";

/**
 * Bento grid: plain-language ideas, each with a real next step.
 * `exchangeExample` is a real exchange listing shown in the sketch (the sketch alone is shown without one).
 */
export function HowItWorks({ exchangeExample }: { exchangeExample?: Listing }) {
  return (
    <section aria-labelledby="how-title" className="py-12 sm:py-20">
      <Container>
        <h2 id="how-title" className="type-display max-w-[26ch] text-[2rem] text-ink sm:text-[2.8rem]">
          ნივთს ახალი პატრონი უნდა, არა თაროზე დაგროვება
        </h2>
        <div className="mt-8 grid gap-4 sm:mt-12 lg:grid-cols-6">
          {/* Exchange: wide tile */}
          <article className="relative overflow-hidden rounded-[28px] bg-graphite p-6 text-white sm:p-8 lg:col-span-4">
            <p className="flex items-center gap-2 text-[13px] font-semibold text-emerald"><ArrowLeftRight className="size-4" aria-hidden="true" />გაცვლა</p>
            <h3 className="type-heading mt-3 max-w-[22ch] text-[1.5rem] sm:text-[1.9rem]">შესთავაზე შენი ნივთი სანაცვლოდ</h3>
            <p className="mt-2 max-w-[44ch] text-[14.5px] leading-relaxed text-white/70">აირჩიე განცხადება, მიუთითე რა გაქვს სანაცვლოდ და მიწერე მფლობელს. გარიგებას ორივე მხარე ადასტურებს.</p>
            <div className="mt-7 flex items-center gap-3 sm:gap-5">
              <Link href={routes.newListing} className="block flex-1 rounded-2xl bg-white/10 p-3 ring-1 ring-white/15 transition-colors hover:bg-white/15">
                <div className="grid h-14 place-items-center rounded-xl bg-white/15"><Plus className="size-5" aria-hidden="true" /></div>
                <p className="mt-2 text-[12.5px] font-medium">დაამატე შენი ნივთი</p>
              </Link>
              <span aria-hidden="true" className="grid size-11 shrink-0 place-items-center rounded-full bg-emerald text-graphite"><ArrowLeftRight className="size-5" /></span>
              {exchangeExample ? (
                <Link href={routes.listing(exchangeExample.id)} className="block min-w-0 flex-1 rounded-2xl bg-white p-3 text-ink transition-shadow hover:shadow-lift">
                  <div className="h-14 overflow-hidden rounded-xl"><ListingMedia listing={exchangeExample} alt="" className="h-full w-full !aspect-auto rounded-none" sizes="400px" /></div>
                  <p className="mt-2 truncate text-[12.5px] font-medium">{exchangeExample.title}</p>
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
              <ButtonLink href={routes.newListing} variant="ghost" size="md" className="text-white hover:bg-white/10 hover:text-white">დაამატე გასაცვლელი</ButtonLink>
            </div>
          </article>

          {/* Free */}
          <article className="rounded-[28px] bg-free-tint p-6 sm:p-8 lg:col-span-2">
            <p className="flex items-center gap-2 text-[13px] font-semibold text-free"><Gift className="size-4" aria-hidden="true" />უფასოდ</p>
            <h3 className="type-heading mt-3 text-[1.4rem] text-ink">აჩუქე ის, რაც სხვას გამოადგება</h3>
            <p className="mt-2 text-[14.5px] leading-relaxed text-ink-soft">ბავშვის ნივთები, წიგნები, ავეჯი. ვინც წაიღებს, ის დაგიკავშირდება.</p>
            <div className="mt-5 flex flex-wrap gap-2.5">
              <ButtonLink href={routes.category("free")} variant="secondary" size="md">ნახე უფასო ნივთები</ButtonLink>
              <ButtonLink href={routes.newListing} variant="ghost" size="md">აჩუქე</ButtonLink>
            </div>
          </article>

          {/* Safety */}
          <article className="rounded-[28px] border border-line bg-paper p-6 sm:p-8 lg:col-span-2">
            <p className="flex items-center gap-2 text-[13px] font-semibold text-saperavi"><ShieldCheck className="size-4" aria-hidden="true" />უსაფრთხოება</p>
            <h3 className="type-heading mt-3 text-[1.4rem] text-ink">კონტაქტი მხოლოდ შენი თანხმობით</h3>
            <p className="mt-2 text-[14.5px] leading-relaxed text-slate">ტელეფონი, WhatsApp და Telegram იმალება, სანამ თავად არ ჩართავ.</p>
            <Link href={routes.page("safety")} className="mt-4 inline-block text-[14px] font-semibold text-saperavi underline">უსაფრთხო გაცვლის წესები</Link>
          </article>

          {/* Ratings */}
          <article className="rounded-[28px] bg-mist p-6 sm:p-8 lg:col-span-4">
            <p className="flex items-center gap-2 text-[13px] font-semibold text-ink-soft"><Star className="size-4" aria-hidden="true" />რეპუტაცია</p>
            <h3 className="type-heading mt-3 max-w-[24ch] text-[1.4rem] text-ink sm:text-[1.7rem]">გარიგების შემდეგ ერთმანეთს აფასებთ</h3>
            <p className="mt-2 max-w-[48ch] text-[14.5px] leading-relaxed text-slate">მომხმარებლის შეფასება და გარიგებების რაოდენობა პროფილზე ჩანს, ამიტომ წინასწარ იცი, ვის ელაპარაკები.</p>
            <div aria-hidden="true" className="mt-5 flex w-fit items-center gap-1 rounded-full bg-paper px-4 py-2 shadow-soft">
              {[0, 1, 2, 3, 4].map((i) => <Star key={i} className="size-4 fill-[#f5b301] text-[#f5b301]" />)}
              <span className="ml-2 text-[13px] font-semibold text-ink">შეფასება</span>
            </div>
          </article>
        </div>
      </Container>
    </section>
  );
}
