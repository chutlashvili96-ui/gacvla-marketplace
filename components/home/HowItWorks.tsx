import Link from "next/link";
import { Suspense } from "react";
import { ArrowLeftRight, Gift, ShieldCheck, Star } from "lucide-react";
import { Container } from "@/components/ui/Container";
import { ExchangeProposer } from "./ExchangeProposer";
import { routes } from "@/lib/routes";
import type { Listing } from "@/lib/types";

/**
 * One working block (offer an exchange) next to three short facts. No pictures and no buttons that
 * the header, the category bar or the lists below already offer.
 * `exchangeTargets` are the real exchange listings the block can offer an item for.
 */
export function HowItWorks({ exchangeTargets = [] }: { exchangeTargets?: Listing[] }) {
  return (
    <section aria-labelledby="how-title" className="py-12 sm:py-16">
      <Container>
        <h2 id="how-title" className="type-display max-w-[26ch] text-[1.8rem] text-ink sm:text-[2.4rem]">
          ნივთს ახალი პატრონი უნდა, არა თაროზე დაგროვება
        </h2>
        <div className="mt-8 grid gap-4 lg:grid-cols-5">
          <article className="rounded-[28px] bg-graphite p-6 text-white sm:p-8 lg:col-span-3">
            <p className="flex items-center gap-2 text-[13px] font-semibold text-emerald"><ArrowLeftRight className="size-4" aria-hidden="true" />გაცვლა</p>
            <h3 className="type-heading mt-3 text-[1.5rem] sm:text-[1.8rem]">შესთავაზე გაცვლა</h3>
            <p className="mt-1.5 text-[14.5px] text-white/70">გარიგებას ორივე მხარე ადასტურებს.</p>
            <Suspense fallback={<div aria-hidden="true" className="mt-6 h-[9.5rem]" />}>
              <ExchangeProposer targets={exchangeTargets} />
            </Suspense>
          </article>

          <ul className="divide-y divide-line rounded-[28px] border border-line bg-paper lg:col-span-2">
            <Fact icon={<Gift className="size-[18px]" />} title="უფასოდ" text="აჩუქე ის, რაც სხვას გამოადგება. ვინც წაიღებს, ის დაგიკავშირდება." />
            <Fact
              icon={<ShieldCheck className="size-[18px]" />}
              title="უსაფრთხოება"
              text="ტელეფონი, WhatsApp და Telegram იმალება, სანამ თავად არ ჩართავ."
              link={{ href: routes.page("safety"), label: "წესები" }}
            />
            <Fact icon={<Star className="size-[18px]" />} title="რეპუტაცია" text="გარიგების შემდეგ ერთმანეთს აფასებთ. შეფასება პროფილზე ჩანს." />
          </ul>
        </div>
      </Container>
    </section>
  );
}

function Fact({ icon, title, text, link }: { icon: React.ReactNode; title: string; text: string; link?: { href: string; label: string } }) {
  return (
    <li className="flex gap-4 p-5 sm:p-6">
      <span className="grid size-9 shrink-0 place-items-center rounded-full bg-mist text-saperavi" aria-hidden="true">{icon}</span>
      <div className="min-w-0">
        <h3 className="text-[15px] font-semibold text-ink">{title}</h3>
        <p className="mt-1 text-[14px] leading-relaxed text-slate">
          {text}
          {link && <> <Link href={link.href} className="font-semibold text-saperavi underline underline-offset-4">{link.label}</Link></>}
        </p>
      </div>
    </li>
  );
}
