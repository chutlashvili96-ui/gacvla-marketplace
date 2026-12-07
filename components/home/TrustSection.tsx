import { Flag, MessageCircleMore, ShieldCheck, Star } from "lucide-react";
import { Container } from "@/components/ui/Container";
import { SectionHeader } from "./SectionHeader";

const points = [
  { icon: ShieldCheck, title: "უსაფრთხო გარიგება", text: "შეხვედრა საჯარო ადგილას, ნივთის გადამოწმება ადგილზე და წინასწარი გადახდის გარეშე." },
  { icon: MessageCircleMore, title: "კონტაქტი შენი თანხმობით", text: "ტელეფონს, WhatsApp-სა და Telegram-ს მხოლოდ ის ხედავს, ვისაც თავად მისცემ უფლებას." },
  { icon: Star, title: "შეფასებები", text: "გარიგების შემდეგ მხარეები ერთმანეთს აფასებენ, ამიტომ მომხმარებლის რეპუტაცია წინასწარ ჩანს." },
  { icon: Flag, title: "საჩივარი და დაბლოკვა", text: "საეჭვო განცხადებას ერთი დაჭერით აცნობებ მოდერატორს, არასასურველ მომხმარებელს კი ბლოკავ." },
];

export function TrustSection() {
  return (
    <section aria-labelledby="trust-title" className="py-12 sm:py-16">
      <Container>
        <SectionHeader id="trust-title" title="ნდობა და უსაფრთხოება" lead="რამდენიმე წესი და ინსტრუმენტი, რომ გაცვლა მშვიდად ჩატარდეს." />
        <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {points.map(({ icon: Icon, title, text }) => (
            <li key={title} className="rounded-[var(--radius-card)] border border-line bg-paper p-5">
              <span className="grid size-10 place-items-center rounded-full bg-saperavi-tint text-saperavi">
                <Icon className="size-5" strokeWidth={1.8} aria-hidden="true" />
              </span>
              <h3 className="type-heading mt-4 text-[16px] text-ink">{title}</h3>
              <p className="mt-1.5 text-[14px] leading-relaxed text-slate">{text}</p>
            </li>
          ))}
        </ul>
      </Container>
    </section>
  );
}
