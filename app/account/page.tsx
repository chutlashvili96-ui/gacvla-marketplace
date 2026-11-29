import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { KeyRound, LogOut, MapPin, Plus } from "lucide-react";
import { signOut } from "@/app/auth/actions";
import { FormMessage } from "@/components/auth/fields";
import { FormSkeleton } from "@/components/auth/AuthShell";
import { ButtonLink } from "@/components/ui/Button";
import { Container } from "@/components/ui/Container";
import { getCurrentUser } from "@/lib/auth/session";
import { defaultLocale, getDictionary } from "@/lib/i18n";
import { routes } from "@/lib/routes";
import { initialOf } from "@/lib/initial";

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
};

const dateFmt = new Intl.DateTimeFormat("ka-GE", { day: "numeric", month: "long", year: "numeric", timeZone: "Asia/Tbilisi" });

async function AccountContent({ searchParams }: { searchParams: PageProps<"/account">["searchParams"] }) {
  const [user, params] = await Promise.all([getCurrentUser(), searchParams]);
  if (!user) redirect(routes.loginThen(routes.account));

  const notice = typeof params.notice === "string" ? notices[params.notice] : undefined;
  const initial = initialOf(user.fullName || user.email);

  return (
    <div className="mt-8 grid gap-6 lg:grid-cols-[minmax(0,380px)_minmax(0,1fr)] lg:items-start">
      {notice && (
        <div className="lg:col-span-2">
          <FormMessage tone="success">{notice}</FormMessage>
        </div>
      )}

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
        <p className="mt-2 max-w-[48ch] text-[14.5px] text-slate">{t.accountPage.myListingsEmpty}</p>
        <ButtonLink href={routes.newListing} className="mt-6 pl-3.5">
          <Plus className="size-[18px]" strokeWidth={2.4} aria-hidden="true" />
          {t.header.postAd}
        </ButtonLink>
      </section>
    </div>
  );
}
