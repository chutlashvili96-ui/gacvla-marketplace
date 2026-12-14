import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { KeyRound, LogOut, MapPin, MessageCircle, Pencil, Plus, User } from "lucide-react";
import { signOut } from "@/app/auth/actions";
import { FormMessage } from "@/components/auth/fields";
import { FormSkeleton } from "@/components/auth/AuthShell";
import { ButtonLink } from "@/components/ui/Button";
import { Container } from "@/components/ui/Container";
import { getCurrentUser } from "@/lib/auth/session";
import { defaultLocale, getDictionary } from "@/lib/i18n";
import { getPlatformSettings } from "@/lib/platform-settings";
import { ListingStatusControls, statusLabel } from "@/components/listings/ListingStatusControls";
import type { ListingStatus, ListingType } from "@/lib/types";
import { routes } from "@/lib/routes";
import { initialOf } from "@/lib/initial";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { AccountActivityPanels, type AccountActivity } from "@/components/account/ActivityPanels";
import { savePayoutAccount } from "@/app/account/actions";

const t = getDictionary(defaultLocale);

export const metadata: Metadata = { title: t.accountPage.title };

export default function AccountPage({ searchParams }: PageProps<"/account">) {
  return (
    <Container className="py-10 sm:py-14">
      <h1 className="type-display text-[2.3rem] text-ink sm:text-[2.7rem]">{t.accountPage.title}</h1>
      <Suspense fallback={<div className="mt-8 max-w-md"><FormSkeleton /></div>}>
        <AccountContent searchParams={searchParams} />
      </Suspense>
    </Container>
  );
}

const notices: Record<string, string> = {
  "password-updated": t.auth.passwordUpdated,
  "email-confirmed": t.auth.emailConfirmed,
  "payment=checking": "გადახდის სტატუსი ბანკთან მოწმდება. დასრულებული გადახდა კაბინეტში გამოჩნდება.",
  "payment=failed": "გადახდა ვერ შესრულდა. სცადე თავიდან ან დაუკავშირდი გამყიდველს.",
  "payment=unavailable": "გადახდის სერვისი ჯერ არ არის გამართული. მოგვიანებით სცადე.",
  "payment=setup": "გადახდის სისტემა ჯერ არ არის დაყენებული.",
  "order=completed": "შეკვეთა მიღებულად დადასტურდა.",
};

const dateFmt = new Intl.DateTimeFormat("ka-GE", { day: "numeric", month: "long", year: "numeric", timeZone: "Asia/Tbilisi" });

async function AccountContent({ searchParams }: { searchParams: PageProps<"/account">["searchParams"] }) {
  const [user, params, settings] = await Promise.all([getCurrentUser(), searchParams, getPlatformSettings()]);
  if (!user) redirect(routes.loginThen(routes.account));
  const statusNotices: Record<string, [string, "success" | "error"]> = {
    updated: ["განცხადება განახლდა.", "success"],
    deleted: ["განცხადება წაიშალა.", "success"],
    blocked: ["ამ განცხადების სტატუსს ახლა ვერ შეცვლი (დაჯავშნილია, ღია შეკვეთა აქვს ან ამ ტიპი დროებით გამორთულია).", "error"],
    invalid: ["მოქმედება არასწორია.", "error"],
    error: ["სტატუსის შეცვლა ვერ მოხერხდა. სცადე თავიდან.", "error"],
  };
  const statusNotice = typeof params.status === "string" ? statusNotices[params.status] : undefined;
  const noticeKey = typeof params.notice === "string" ? params.notice : typeof params.payment === "string" ? `payment=${params.payment}` : typeof params.order === "string" ? `order=${params.order}` : "";
  const notice = notices[noticeKey];
  const initial = initialOf(user.fullName || user.email);
  const supabase = await createSupabaseServerClient();
  const { data: activityData, error: activityError } = supabase
    ? await supabase.rpc("get_account_activity")
    : { data: null, error: true };
  const activity = !activityError && activityData ? activityData as AccountActivity : null;
  const { data: payoutData } = supabase
    ? await supabase.from("seller_payout_accounts").select("iban").eq("user_id", user.id).maybeSingle<{ iban: string }>()
    : { data: null };
  const { data: listingData } = supabase
    ? await supabase.from("listings").select("id,title,status,type,price_gel,removed_by_admin,created_at").eq("owner_id", user.id).or("status.neq.removed,removed_by_admin.eq.true").order("created_at", { ascending: false }).limit(50)
    : { data: null };

  return (
    <div className="mt-8 grid gap-6 lg:grid-cols-[minmax(0,380px)_minmax(0,1fr)] lg:items-start">
      {notice && (
        <div className="lg:col-span-2">
          <FormMessage tone="success">{notice}</FormMessage>
        </div>
      )}
      {statusNotice && <div className="lg:col-span-2"><FormMessage tone={statusNotice[1]}>{statusNotice[0]}</FormMessage></div>}
      {params.payout === "saved" && <div className="lg:col-span-2"><FormMessage tone="success">საბანკო ანგარიში შენახულია.</FormMessage></div>}
      {params.profile === "saved" && <div className="lg:col-span-2"><FormMessage tone="success">პროფილი შენახულია.</FormMessage></div>}
      {params.payout === "invalid" && <div className="lg:col-span-2"><FormMessage tone="error">შეიყვანე მოქმედი ქართული IBAN.</FormMessage></div>}
      {params.payout === "error" && <div className="lg:col-span-2"><FormMessage tone="error">საბანკო ანგარიშის შენახვა ვერ მოხერხდა.</FormMessage></div>}

      <section aria-labelledby="profile-title" className="rounded-[var(--radius-card)] p-6 ring-1 ring-line">
        <h2 id="profile-title" className="sr-only">
          {t.accountPage.profile}
        </h2>
        <div className="flex items-center gap-4">
          <span className="grid size-16 shrink-0 place-items-center rounded-full bg-saperavi-tint text-[1.6rem] font-bold text-saperavi">
            {initial}
          </span>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <p className="type-heading truncate text-[1.35rem] text-ink">{user.fullName}</p>
              {user.role === "admin" && (
                <span className="rounded-full bg-saperavi-tint px-2.5 py-1 text-[11px] font-bold text-saperavi">
                  {t.accountPage.adminRole}
                </span>
              )}
            </div>
            <p className="truncate text-[14px] text-slate">{user.email}</p>
            {user.phone && <p className="mt-0.5 text-[13px] text-slate">{user.phone}</p>}
          </div>
        </div>
        <dl className="mt-6 space-y-3 border-t border-line pt-5 text-[14px]">
          {user.city && (
            <div className="flex items-center justify-between gap-4">
              <dt className="text-slate">{t.auth.city}</dt>
              <dd className="flex items-center gap-1.5 font-medium text-ink">
                <MapPin className="size-4 text-muted" aria-hidden="true" />
                {user.district ? `${user.city}, ${user.district}` : user.city}
              </dd>
            </div>
          )}
          {user.createdAt && (
            <div className="flex items-center justify-between gap-4">
              <dt className="text-slate">{t.accountPage.memberSince}</dt>
              <dd className="font-medium text-ink">{dateFmt.format(new Date(user.createdAt))}</dd>
            </div>
          )}
        </dl>
        <div className="mt-6 flex flex-col gap-2 border-t border-line pt-5">
          {user.role === "admin" && (
            <Link
              href={routes.admin}
              className="flex items-center gap-3 rounded-lg px-2 py-2 text-[14px] font-semibold text-saperavi hover:bg-saperavi-tint"
            >
              {t.adminPage.title}
            </Link>
          )}
          <Link
            href="/messages"
            className="flex items-center gap-3 rounded-lg px-2 py-2 text-[14px] font-medium text-ink-soft hover:bg-mist hover:text-ink"
          >
            <MessageCircle className="size-[18px]" aria-hidden="true" />
            მიმოწერები
          </Link>
          <Link
            href="/account/edit"
            className="flex items-center gap-3 rounded-lg px-2 py-2 text-[14px] font-medium text-ink-soft hover:bg-mist hover:text-ink"
          >
            <Pencil className="size-[18px]" aria-hidden="true" />
            პროფილის რედაქტირება
          </Link>
          <Link
            href={`/u/${user.id}`}
            className="flex items-center gap-3 rounded-lg px-2 py-2 text-[14px] font-medium text-ink-soft hover:bg-mist hover:text-ink"
          >
            <User className="size-[18px]" aria-hidden="true" />
            ჩემი საჯარო გვერდი
          </Link>
          <Link
            href={routes.updatePassword}
            className="flex items-center gap-3 rounded-lg px-2 py-2 text-[14px] font-medium text-ink-soft hover:bg-mist hover:text-ink"
          >
            <KeyRound className="size-[18px]" aria-hidden="true" />
            {t.accountPage.changePassword}
          </Link>
          <form action={signOut}>
            <button
              type="submit"
              className="flex w-full items-center gap-3 rounded-lg px-2 py-2 text-left text-[14px] font-medium text-sell hover:bg-sell-tint"
            >
              <LogOut className="size-[18px]" aria-hidden="true" />
              {t.auth.logout}
            </button>
          </form>
        </div>
      </section>

      <section aria-labelledby="my-listings-title" className="rounded-[var(--radius-card)] bg-mist p-6 sm:p-8">
        <h2 id="my-listings-title" className="type-heading text-[1.4rem] text-ink">
          {t.accountPage.myListings}
        </h2>
        {listingData?.length ? <ul className="mt-4 divide-y divide-line">
          {listingData.map((listing) => <li key={listing.id} className="py-3 first:pt-0 last:pb-0"><div className="flex items-center justify-between gap-3"><div className="min-w-0"><Link href={`/listing/${listing.id}`} className="font-semibold text-ink hover:underline">{listing.title}</Link><p className="mt-1 text-xs text-slate">{statusLabel(listing.status as ListingStatus, listing.type as ListingType)}{settings.paymentsEnabled && listing.price_gel ? ` · ${listing.price_gel} ₾` : ""}</p></div>{["draft", "active", "expired"].includes(listing.status) && !listing.removed_by_admin && <Link href={routes.editListing(listing.id)} className="shrink-0 text-sm font-semibold text-saperavi underline">რედაქტირება</Link>}</div><div className="mt-2"><ListingStatusControls compact listingId={listing.id} type={listing.type as ListingType} status={listing.status as ListingStatus} removedByAdmin={listing.removed_by_admin} returnTo={routes.account} /></div></li>)}
        </ul> : <p className="mt-2 max-w-[48ch] text-[14.5px] text-slate">ჯერ განცხადებები არ გაქვს.</p>}
        <ButtonLink href={routes.newListing} className="mt-6 pl-3.5">
          <Plus className="size-[18px]" strokeWidth={2.4} aria-hidden="true" />
          {t.header.postAd}
        </ButtonLink>
      </section>
      {settings.paymentsEnabled && <section aria-labelledby="payout-account-title" className="rounded-[var(--radius-card)] p-6 ring-1 ring-line sm:p-8">
        <h2 id="payout-account-title" className="type-heading text-xl text-ink">ჩარიცხვის ანგარიში</h2>
        <p className="mt-2 text-sm leading-relaxed text-slate">გაყიდვის თანხის ავტომატურად ჩასარიცხად დაამატე ქართული IBAN. მონაცემს მხოლოდ შენ და გადახდის სერვერი იყენებთ.</p>
        <form action={savePayoutAccount} className="mt-5 flex flex-col gap-3 sm:flex-row">
          <label className="sr-only" htmlFor="payout-iban">IBAN</label>
          <input id="payout-iban" name="iban" type="text" autoComplete="off" maxLength={34} required defaultValue={payoutData?.iban ?? ""} placeholder="GE00XX0000000000000000" className="h-11 min-w-0 flex-1 rounded-[var(--radius-control)] bg-paper px-3 text-sm uppercase text-ink outline-none ring-1 ring-line hover:ring-line-strong focus:ring-2 focus:ring-saperavi" />
          <button type="submit" className="inline-flex h-11 items-center justify-center rounded-full bg-saperavi px-4 text-sm font-semibold text-white hover:bg-saperavi-deep">ანგარიშის შენახვა</button>
        </form>
      </section>}
      {settings.paymentsEnabled && <div className="lg:col-span-2">
        <AccountActivityPanels activity={activity} unavailable={Boolean(activityError)} />
      </div>}
    </div>
  );
}
