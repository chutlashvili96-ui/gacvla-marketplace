import type { Metadata } from "next";
import { Suspense } from "react";
import { FormMessage } from "@/components/auth/fields";
import { BackButton } from "@/components/ui/BackButton";
import { buttonClasses } from "@/components/ui/Button";
import { Container } from "@/components/ui/Container";
import { routes } from "@/lib/routes";
import { sendContactMessage } from "./actions";

export const metadata: Metadata = { title: "კონტაქტი", description: "მოგვწერე შეკითხვა, წინადადება ან პრობლემა." };

const inputClass = "w-full rounded-[var(--radius-control)] bg-paper px-3 text-sm text-ink outline-none ring-1 ring-line hover:ring-line-strong focus:ring-2 focus:ring-saperavi";
const errors: Record<string, string> = {
  name: "მიუთითე სახელი.",
  email: "შეიყვანე სწორი ელფოსტა, რომ გიპასუხოთ.",
  message: "შეტყობინება უნდა იყოს 10-დან 3000 სიმბოლომდე.",
  save: "გაგზავნა ვერ მოხერხდა. სცადე ცოტა ხანში.",
};

export default function ContactPage({ searchParams }: PageProps<"/contact">) {
  return (
    <Container className="py-8 sm:py-12">
      <BackButton fallbackHref={routes.home} />
      <h1 className="type-display mt-6 text-3xl text-ink sm:text-4xl">კონტაქტი</h1>
      <p className="mt-3 max-w-xl text-[15px] leading-relaxed text-slate">გვაქვს შეკითხვა, იდეა ან პრობლემა? მოგვწერე და პასუხს ელფოსტაზე მიიღებ. თუ საუბარია კონკრეტულ განცხადებაზე, მიუთითე მისი ბმული.</p>
      <Suspense fallback={<div className="min-h-[40vh]" />}>
        <ContactForm searchParams={searchParams} />
      </Suspense>
    </Container>
  );
}

async function ContactForm({ searchParams }: { searchParams: PageProps<"/contact">["searchParams"] }) {
  const query = await searchParams;
  const sent = query.sent === "1";
  const error = typeof query.error === "string" ? errors[query.error] : undefined;
  return (
    <div className="mt-6 max-w-xl">
      {sent && <FormMessage tone="success">მადლობა! შეტყობინება გაგზავნილია.</FormMessage>}
      {error && <FormMessage tone="error">{error}</FormMessage>}
      {!sent && (
        <form action={sendContactMessage} className="mt-4 grid gap-4 rounded-2xl p-5 ring-1 ring-line sm:p-7">
          <label><span className="mb-1.5 block text-[13px] font-semibold text-ink-soft">სახელი</span><input className={`${inputClass} h-11`} name="name" required maxLength={100} autoComplete="name" /></label>
          <label><span className="mb-1.5 block text-[13px] font-semibold text-ink-soft">ელფოსტა</span><input className={`${inputClass} h-11`} name="email" type="email" required maxLength={200} autoComplete="email" /></label>
          <label><span className="mb-1.5 block text-[13px] font-semibold text-ink-soft">შეტყობინება</span><textarea className={`${inputClass} h-36 py-2`} name="message" required minLength={10} maxLength={3000} /></label>
          <div className="hidden" aria-hidden="true"><label>არ შეავსო<input name="website" tabIndex={-1} autoComplete="off" /></label></div>
          <button type="submit" className={buttonClasses({ variant: "primary" })}>გაგზავნა</button>
        </form>
      )}
    </div>
  );
}
