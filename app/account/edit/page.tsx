import type { Metadata } from "next";
import { Suspense } from "react";
import { FormMessage } from "@/components/auth/fields";
import { RequireUser } from "@/components/auth/RequireUser";
import { BackButton } from "@/components/ui/BackButton";
import { buttonClasses } from "@/components/ui/Button";
import { Container } from "@/components/ui/Container";
import { getCurrentUser } from "@/lib/auth/session";
import { cities } from "@/lib/data/locations";
import { routes } from "@/lib/routes";
import { updateProfile } from "../actions";

export const metadata: Metadata = { title: "პროფილის რედაქტირება", robots: { index: false } };

const inputClass = "h-11 w-full rounded-[var(--radius-control)] bg-paper px-3 text-sm text-ink outline-none ring-1 ring-line-strong focus:ring-2 focus:ring-ink";
const errors: Record<string, string> = {
  name: "სახელი უნდა იყოს 2-დან 100 სიმბოლომდე.",
  bio: "აღწერა მაქსიმუმ 500 სიმბოლოა.",
  save: "ცვლილებები ვერ შეინახა. სცადე თავიდან.",
};

export default function EditProfilePage({ searchParams }: PageProps<"/account/edit">) {
  return (
    <Suspense fallback={<div className="min-h-[60vh]" />}>
      <RequireUser returnTo="/account/edit"><EditProfile searchParams={searchParams} /></RequireUser>
    </Suspense>
  );
}

async function EditProfile({ searchParams }: { searchParams: PageProps<"/account/edit">["searchParams"] }) {
  const [user, query] = await Promise.all([getCurrentUser(), searchParams]);
  if (!user) return null;
  const error = typeof query.error === "string" ? errors[query.error] : undefined;
  return (
    <Container className="py-8 sm:py-10">
      <BackButton fallbackHref={routes.account} />
      <h1 className="type-display mt-5 text-3xl text-ink sm:text-4xl">პროფილის რედაქტირება</h1>
      {error && <div className="mt-5 max-w-xl"><FormMessage tone="error">{error}</FormMessage></div>}
      <form action={updateProfile} className="mt-6 grid max-w-xl gap-5 rounded-2xl p-5 ring-1 ring-line sm:p-7">
        <label><span className="mb-1.5 block text-[13px] font-semibold text-ink-soft">სახელი და გვარი</span>
          <input className={inputClass} name="fullName" required minLength={2} maxLength={100} defaultValue={user.fullName} />
        </label>
        <label><span className="mb-1.5 block text-[13px] font-semibold text-ink-soft">ქალაქი</span>
          <select className={inputClass} name="city" defaultValue={user.city ?? "თბილისი"}>
            {cities.map((c) => <option key={c.slug} value={c.name}>{c.name}</option>)}
          </select>
        </label>
        <label><span className="mb-1.5 block text-[13px] font-semibold text-ink-soft">რამდენიმე სიტყვა შენ შესახებ (არასავალდებულო)</span>
          <textarea className={`${inputClass} h-28 py-2`} name="bio" maxLength={500} defaultValue={user.bio ?? ""} placeholder="მაგ.: ვცვლი წიგნებსა და საბავშვო ნივთებს, შეხვედრა შეიძლება ვაკეში." />
        </label>
        <p className="text-[12.5px] text-muted">ეს ინფორმაცია სხვა მომხმარებლებსაც დაუჩანს შენს საჯარო გვერდზე. ელფოსტა და ტელეფონი არ ჩანს.</p>
        <button type="submit" className={buttonClasses({ variant: "primary" })}>შენახვა</button>
      </form>
    </Container>
  );
}
