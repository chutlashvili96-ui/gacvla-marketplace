import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { Suspense } from "react";
import { ArrowLeft, KeyRound, ShieldCheck, UserRound } from "lucide-react";
import { sendManagedPasswordReset, updateManagedProfile } from "@/app/admin/actions";
import { FormMessage } from "@/components/auth/fields";
import { Container } from "@/components/ui/Container";
import { buttonClasses } from "@/components/ui/Button";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { getCurrentUser } from "@/lib/auth/session";
import { defaultLocale, getDictionary } from "@/lib/i18n";
import { routes } from "@/lib/routes";
import { AccountActivityPanels, type AccountActivity } from "@/components/account/ActivityPanels";

const t = getDictionary(defaultLocale);
export const metadata: Metadata = { title: t.adminPage.details };

interface ManagedProfile {
  id: string;
  email: string | null;
  phone: string | null;
  full_name: string;
  city: string | null;
  district: string | null;
  bio: string | null;
  role: "user" | "admin";
  is_suspended: boolean;
  created_at: string | null;
  last_sign_in_at: string | null;
}

const uuidPattern = /^[0-9a-f]{8}-[0-9a-f-]{27}$/i;
const dateFmt = new Intl.DateTimeFormat("ka-GE", {
  day: "numeric", month: "long", year: "numeric", hour: "2-digit", minute: "2-digit", timeZone: "Asia/Tbilisi",
});
const inputClass = "h-11 w-full rounded-[var(--radius-control)] bg-paper px-3 text-sm text-ink outline-none ring-1 ring-line hover:ring-line-strong focus:ring-2 focus:ring-saperavi";
const labelClass = "mb-1.5 block text-[13px] font-semibold text-ink-soft";

export default function AdminUserPage({ params, searchParams }: PageProps<"/admin/users/[id]">) {
  return (
    <Container className="py-10 sm:py-14">
      <Suspense fallback={<div className="min-h-96 animate-pulse rounded-2xl bg-mist" />}>
        <AdminUserContent params={params} searchParams={searchParams} />
      </Suspense>
    </Container>
  );
}

async function AdminUserContent({
  params,
  searchParams,
}: {
  params: PageProps<"/admin/users/[id]">["params"];
  searchParams: PageProps<"/admin/users/[id]">["searchParams"];
}) {
  const [viewer, { id }, query] = await Promise.all([getCurrentUser(), params, searchParams]);
  if (!viewer) redirect(routes.loginThen(routes.admin));
  if (viewer.role !== "admin") redirect(routes.account);
  if (!uuidPattern.test(id)) notFound();

  const supabase = await createSupabaseServerClient();
  if (!supabase) redirect(routes.account);
  const [{ data, error }, { data: activityData, error: activityError }] = await Promise.all([
    supabase.rpc("admin_get_user_details", { p_user_id: id }),
    supabase.rpc("admin_get_user_activity", { p_user_id: id }),
  ]);
  if (error) console.error("Admin user detail lookup failed:", error.code);
  const profile = (Array.isArray(data) ? data[0] : null) as ManagedProfile | null;
  if (!profile && !error) notFound();
  const errorKind = typeof query.error === "string" ? query.error : "";

  return (
    <div>
      <Link href={routes.admin} className="inline-flex items-center gap-2 text-sm font-semibold text-slate hover:text-ink">
        <ArrowLeft className="size-4" aria-hidden="true" /> {t.adminPage.back}
      </Link>
      <header className="mt-6 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <span className="grid size-12 place-items-center rounded-2xl bg-saperavi-tint text-saperavi">
            <UserRound className="size-6" aria-hidden="true" />
          </span>
          <div>
            <h1 className="type-display text-3xl text-ink">{profile?.full_name ?? t.adminPage.details}</h1>
            <p className="text-sm text-slate">{profile?.email ?? ""}</p>
          </div>
        </div>
        <span className="inline-flex items-center gap-1.5 rounded-full bg-saperavi-tint px-3 py-1 text-xs font-bold text-saperavi">
          <ShieldCheck className="size-4" aria-hidden="true" /> {t.adminPage.adminViewNote}
        </span>
      </header>

      {error && <div className="mt-6"><FormMessage tone="error">{t.adminPage.setupRequired}</FormMessage></div>}
      {query.updated === "1" && <div className="mt-6"><FormMessage tone="success">{t.adminPage.profileUpdated}</FormMessage></div>}
      {query.reset === "sent" && <div className="mt-6"><FormMessage tone="success">{t.adminPage.resetSent}</FormMessage></div>}
      {errorKind && (
        <div className="mt-6">
          <FormMessage tone="error">
            {errorKind === "rate" ? t.adminPage.resetRateLimit : errorKind === "lookup" ? t.adminPage.lookupError : errorKind === "update" ? t.adminPage.profileUpdateError : t.adminPage.resetError}
          </FormMessage>
        </div>
      )}

      {profile && (
        <div className="mt-8 grid gap-6 xl:grid-cols-[minmax(0,1fr)_minmax(0,0.8fr)]">
          <section className="rounded-2xl p-5 ring-1 ring-line sm:p-6" aria-labelledby="profile-edit-title">
            <h2 id="profile-edit-title" className="type-heading text-xl text-ink">{t.adminPage.editProfile}</h2>
            <p className="mt-1 text-sm text-slate">{t.adminPage.emailReadOnly}</p>
            <dl className="mt-5 grid gap-3 border-b border-line pb-5 text-sm sm:grid-cols-2">
              <div><dt className="text-slate">{t.adminPage.role}</dt><dd className="mt-1 font-semibold text-ink">{profile.role === "admin" ? t.adminPage.admin : t.adminPage.member}</dd></div>
              <div><dt className="text-slate">{t.adminPage.status}</dt><dd className="mt-1 font-semibold text-ink">{profile.is_suspended ? t.adminPage.suspended : t.adminPage.active}</dd></div>
              <div><dt className="text-slate">{t.adminPage.joinedAt}</dt><dd className="mt-1 text-ink">{profile.created_at ? dateFmt.format(new Date(profile.created_at)) : "—"}</dd></div>
              <div><dt className="text-slate">{t.adminPage.lastSignIn}</dt><dd className="mt-1 text-ink">{profile.last_sign_in_at ? dateFmt.format(new Date(profile.last_sign_in_at)) : "—"}</dd></div>
            </dl>
            {profile.role === "admin" ? (
              <p className="mt-5 text-sm text-muted">{t.adminPage.adminProtected}</p>
            ) : (
              <form action={updateManagedProfile} className="mt-5 grid gap-4 sm:grid-cols-2">
                <input type="hidden" name="userId" value={profile.id} />
                <label><span className={labelClass}>{t.adminPage.fullName}</span><input className={inputClass} name="fullName" required minLength={2} maxLength={60} defaultValue={profile.full_name} /></label>
                <label><span className={labelClass}>{t.adminPage.phone}</span><input className={inputClass} name="phone" type="tel" maxLength={32} defaultValue={profile.phone ?? ""} /></label>
                <label><span className={labelClass}>{t.adminPage.city}</span><input className={inputClass} name="city" maxLength={80} defaultValue={profile.city ?? ""} /></label>
                <label><span className={labelClass}>{t.adminPage.district}</span><input className={inputClass} name="district" maxLength={80} defaultValue={profile.district ?? ""} /></label>
                <label className="sm:col-span-2"><span className={labelClass}>{t.adminPage.bio}</span><textarea className={`${inputClass} h-28 py-2`} name="bio" maxLength={500} defaultValue={profile.bio ?? ""} /></label>
                <button type="submit" className={`${buttonClasses({ variant: "primary" })} sm:col-span-2`}>{t.adminPage.saveProfile}</button>
              </form>
            )}
          </section>

          <div className="space-y-6">
            <section className="rounded-2xl p-5 ring-1 ring-line sm:p-6" aria-labelledby="contact-title">
              <h2 id="contact-title" className="type-heading text-xl text-ink">{t.adminPage.contactDetails}</h2>
              <dl className="mt-4 space-y-3 text-sm">
                <div><dt className="text-slate">{t.adminPage.user}</dt><dd className="mt-1 font-medium text-ink">{profile.full_name}</dd></div>
                <div><dt className="text-slate">{t.auth.email}</dt><dd className="mt-1 font-medium text-ink">{profile.email ?? "—"}</dd></div>
                <div><dt className="text-slate">{t.adminPage.phone}</dt><dd className="mt-1 font-medium text-ink">{profile.phone ?? "—"}</dd></div>
                <div><dt className="text-slate">{t.adminPage.city}</dt><dd className="mt-1 font-medium text-ink">{[profile.city, profile.district].filter(Boolean).join(", ") || "—"}</dd></div>
                <div><dt className="text-slate">{t.adminPage.bio}</dt><dd className="mt-1 whitespace-pre-wrap text-ink">{profile.bio || "—"}</dd></div>
              </dl>
            </section>

            <section className="rounded-2xl bg-mist p-5 sm:p-6" aria-labelledby="password-reset-title">
              <h2 id="password-reset-title" className="type-heading flex items-center gap-2 text-xl text-ink"><KeyRound className="size-5" aria-hidden="true" />{t.adminPage.passwordReset}</h2>
              <p className="mt-2 text-sm text-slate">{t.adminPage.passwordNote}</p>
              <form action={sendManagedPasswordReset} className="mt-4">
                <input type="hidden" name="userId" value={profile.id} />
                <button type="submit" className={buttonClasses({ variant: "secondary" })}>{t.adminPage.sendResetLink}</button>
              </form>
            </section>

          </div>
        </div>
      )}
      {profile && <Link href={`${routes.adminListings}?owner_id=${profile.id}`} className={`${buttonClasses({ variant: "secondary" })} mt-6`}>ამ მომხმარებლის განცხადებები რეესტრში</Link>}
      {profile && <AccountActivityPanels activity={!activityError && activityData ? activityData as AccountActivity : null} unavailable={Boolean(activityError)} canConfirm={false} showListings adminView />}
    </div>
  );
}
