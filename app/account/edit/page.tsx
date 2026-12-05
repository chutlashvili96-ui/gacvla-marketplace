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
import { AvatarInput } from "@/components/account/AvatarInput";
import { Avatar } from "@/components/ui/Avatar";
import { updateAvatar, updateProfile } from "../actions";

export const metadata: Metadata = { title: "პროფილის რედაქტირება", robots: { index: false } };

const inputClass = "h-11 w-full rounded-[var(--radius-control)] bg-paper px-3 text-sm text-ink outline-none ring-1 ring-line-strong focus:ring-2 focus:ring-ink";
const errors: Record<string, string> = {
  name: "სახელი უნდა იყოს 2-დან 100 სიმბოლომდე.",
  bio: "აღწერა მაქსიმუმ 500 სიმბოლოა.",
  phone: "მიუთითე სწორი ტელეფონის ნომერი (მაგ. 555 12 34 56). WhatsApp-ისა და Telegram-ისთვის ნომერი აუცილებელია.",
  telegram: "Telegram-ის სახელი უნდა იყოს 5–32 სიმბოლო: ლათინური ასოები, ციფრები ან _ .",
  avatar: "სურათი ვერ აიტვირთა. სცადე თავიდან.",
  "avatar-none": "ჯერ აირჩიე სურათი.",
  "avatar-type": "სურათის ფორმატი არ ვარგა. გამოიყენე JPG, PNG ან WebP.",
  "avatar-size": "სურათი ძალიან დიდია (მაქსიმუმ 2 მბ).",
  "avatar-upload": "სურათი სერვერმა არ მიიღო. გადაამოწმე, რომ SQL 0011 გაშვებულია და სცადე თავიდან.",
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
      {query.avatar === "saved" && <div className="mt-5 max-w-xl"><FormMessage tone="success">სურათი განახლდა.</FormMessage></div>}
      <form action={updateAvatar} className="mt-6 flex max-w-xl flex-wrap items-center gap-4 rounded-2xl p-5 ring-1 ring-line sm:p-7">
        <Avatar name={user.fullName || user.email} url={user.avatarUrl} className="size-20 text-3xl" />
        <div className="grid min-w-0 flex-1 gap-2">
          <AvatarInput />
          <p className="text-[12.5px] text-muted">JPG, PNG ან WebP, მაქსიმუმ 2 მბ.</p>
          <div className="flex flex-wrap gap-3">
            <button type="submit" className={buttonClasses({ variant: "secondary", size: "sm" })}>სურათის ატვირთვა</button>
            {user.avatarUrl && <button type="submit" name="remove" value="1" className="text-sm font-semibold text-slate underline underline-offset-4">წაშლა</button>}
          </div>
        </div>
      </form>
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
        <fieldset className="grid gap-3 rounded-xl bg-mist p-4">
          <legend className="px-1 text-[13px] font-semibold text-ink-soft">პირდაპირი კონტაქტი (არასავალდებულო)</legend>
          <label><span className="mb-1.5 block text-[13px] font-semibold text-ink-soft">ტელეფონის ნომერი</span>
            <input className={inputClass} name="phone" type="tel" maxLength={32} defaultValue={user.phone ?? ""} placeholder="555 12 34 56" />
          </label>
          <label className="flex items-start gap-2 text-sm text-ink"><input type="checkbox" name="whatsappEnabled" defaultChecked={user.whatsappEnabled} className="mt-1" />
            <span>თანახმა ვარ, განცხადების მნახველებმა WhatsApp-ზე დამიკავშირდნენ ამ ნომრით</span></label>
          <label className="flex items-start gap-2 text-sm text-ink"><input type="checkbox" name="telegramEnabled" defaultChecked={user.telegramEnabled} className="mt-1" />
            <span>თანახმა ვარ, Telegram-ზე დამიკავშირდნენ</span></label>
          <label><span className="mb-1.5 block text-[13px] font-semibold text-ink-soft">Telegram-ის სახელი (არასავალდებულო, უფრო საიმედოა ვიდრე ნომერი)</span>
            <input className={inputClass} name="telegramUsername" maxLength={33} defaultValue={user.telegramUsername ?? ""} placeholder="@username" />
          </label>
          <p className="text-[12.5px] text-muted">ნომერი ჩანს მხოლოდ შესულ მომხმარებლებს, მხოლოდ შენს აქტიურ განცხადებებზე და მხოლოდ მაშინ, თუ ზემოთ თანხმობას მონიშნავ. ნებისმიერ დროს გამორთავ.</p>
        </fieldset>
        <p className="text-[12.5px] text-muted">ეს ინფორმაცია სხვა მომხმარებლებსაც დაუჩანს შენს საჯარო გვერდზე. ელფოსტა არ ჩანს.</p>
        <button type="submit" className={buttonClasses({ variant: "primary" })}>შენახვა</button>
      </form>
    </Container>
  );
}
