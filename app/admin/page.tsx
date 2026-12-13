import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { ArrowLeft, ShieldCheck, UserRound, UserRoundCheck, UserRoundX } from "lucide-react";
import { markContactHandled, resolveReport, resolveOrderReview, setUserSuspension } from "@/app/admin/actions";
import { PlatformSettingsForm } from "@/components/admin/PlatformSettingsForm";
import { getAdminStats } from "@/lib/data/admin-stats";
import { getPlatformSettings } from "@/lib/platform-settings";
import { logError } from "@/lib/log";
import { FormMessage } from "@/components/auth/fields";
import { Container } from "@/components/ui/Container";
import { buttonClasses } from "@/components/ui/Button";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { getCurrentUser } from "@/lib/auth/session";
import { defaultLocale, getDictionary } from "@/lib/i18n";
import { routes } from "@/lib/routes";

const t = getDictionary(defaultLocale);
export const metadata: Metadata = { title: t.adminPage.title };

interface AdminProfile {
  id: string;
  email: string | null;
  phone: string | null;
  full_name: string;
  city: string | null;
  role: "user" | "admin";
  is_suspended: boolean;
  created_at: string;
}

const dateFmt = new Intl.DateTimeFormat("ka-GE", {
  day: "numeric", month: "short", year: "numeric", timeZone: "Asia/Tbilisi",
});

const reasonLabels: Record<string, string> = {
  prohibited: "აკრძალული ნივთი", scam: "თაღლითობა", spam: "სპამი", wrong_category: "არასწორი კატეგორია", offensive: "შეურაცხმყოფელი", other: "სხვა",
};

export default function AdminPage({ searchParams }: PageProps<"/admin">) {
  return (
    <Container className="py-10 sm:py-14">
      <Suspense fallback={<div className="min-h-64 animate-pulse rounded-2xl bg-mist" />}>
        <AdminContent searchParams={searchParams} />
      </Suspense>
    </Container>
  );
}

async function AdminContent({ searchParams }: { searchParams: PageProps<"/admin">["searchParams"] }) {
  const [user, params] = await Promise.all([getCurrentUser(), searchParams]);
  if (!user) redirect(routes.loginThen(routes.admin));
  if (user.role !== "admin") redirect(routes.account);

  const supabase = await createSupabaseServerClient();
  if (!supabase) redirect(routes.account);

  const { data, error } = await supabase.rpc("admin_list_profiles");
  if (error) logError("Admin profile list failed", error);
  const settings = await getPlatformSettings();
  const { data: reviewData } = await supabase.rpc("admin_list_orders_needing_review");
  const reviewOrders = (Array.isArray(reviewData) ? reviewData : []) as Array<{ id: string; listing_id: string; listing_title: string; status: string; amount_gel: number; refunded_gel: number; created_at: string }>;
  const { data: contactData } = await supabase.from("contact_messages").select("id,name,email,message,created_at")
    .eq("handled", false).order("created_at", { ascending: false }).limit(50);
  const contactMessages = (contactData ?? []) as Array<{ id: string; name: string; email: string; message: string; created_at: string }>;
  const { data: reportData } = await supabase.rpc("admin_list_reports", { p_status: "open" });
  const reports = (Array.isArray(reportData) ? reportData : []) as Array<{ id: string; reason: string; details: string | null; created_at: string; listing_id: string | null; listing_title: string | null; target_user_id: string | null; target_user_name: string | null; reporter_name: string | null; reports_on_target: number; source: string }>;
  const stats = await getAdminStats(supabase);
  const settingsNotice = typeof params.settings === "string" ? params.settings : "";
  const profiles = (Array.isArray(data) ? data : []) as AdminProfile[];
  const queryError = typeof params.error === "string" ? params.error : "";

  return (
    <div>
      <Link href={routes.account} className="inline-flex items-center gap-2 text-sm font-semibold text-slate hover:text-ink">
        <ArrowLeft className="size-4" aria-hidden="true" /> {t.adminPage.back}
      </Link>
      <div className="mt-6 flex items-center gap-3">
        <span className="grid size-12 place-items-center rounded-2xl bg-saperavi-tint text-saperavi">
          <ShieldCheck className="size-6" aria-hidden="true" />
        </span>
        <div>
          <h1 className="type-display text-3xl text-ink">{t.adminPage.title}</h1>
          <p className="text-sm text-slate">{t.adminPage.subtitle}</p>
        </div>
      </div>

      <Link href={routes.adminListings} target="_blank" className={`${buttonClasses({ variant: "primary" })} mt-6`}>განცხადებები ↗</Link>

      {settingsNotice === "saved" && <div className="mt-6"><FormMessage tone="success">პარამეტრები შენახულია.</FormMessage></div>}
      {settingsNotice && settingsNotice !== "saved" && <div className="mt-6"><FormMessage tone="error">{settingsNotice === "setup" ? "ჯერ გაუშვი supabase/migrations/0007_launch_mode.sql Supabase-ში." : settingsNotice === "invalid" ? "მონიშნე მინიმუმ ერთი ტიპი; გადახდებისთვის „იყიდება“ აუცილებელია." : "პარამეტრები ვერ შეინახა."}</FormMessage></div>}
      <PlatformSettingsForm settings={settings} />
      {reviewOrders.length > 0 && (
        <section className="mt-8 rounded-2xl p-5 ring-1 ring-sell/40" aria-labelledby="review-title">
          <h2 id="review-title" className="font-bold text-ink">შეკვეთები, რომლებიც ხელით გადახედვას საჭიროებს ({reviewOrders.length})</h2>
          <p className="mt-1 text-sm text-slate">მაგ.: დაგვიანებული გადახდა უკვე სხვაზე გაცემულ ნივთზე, ან ნაწილობრივი დაბრუნება გადარიცხვის შემდეგ.</p>
          <ul className="mt-3 divide-y divide-line text-sm">
            {reviewOrders.map((order) => (
              <li key={order.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
                <span><Link href={routes.listing(order.listing_id)} className="font-semibold text-ink hover:underline">{order.listing_title}</Link> · {order.amount_gel} ₾ · {order.status}{order.refunded_gel > 0 ? ` · დაბრუნებული ${order.refunded_gel} ₾` : ""}</span>
                <form action={resolveOrderReview}><input type="hidden" name="orderId" value={order.id} /><button className={buttonClasses({ variant: "secondary", size: "sm" })} type="submit">დამუშავებულია</button></form>
              </li>
            ))}
          </ul>
        </section>
      )}
      <section className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-6" aria-label="სტატისტიკა">
        {stats.map(([label, value]) => (
          <div key={label} className="rounded-2xl p-4 ring-1 ring-line">
            <p className="text-2xl font-bold text-ink">{value ?? "—"}</p>
            <p className="mt-1 text-xs text-slate">{label}</p>
          </div>
        ))}
      </section>
      <section className="mt-8 rounded-2xl p-5 ring-1 ring-line" aria-labelledby="reports-title">
        <h2 id="reports-title" className="font-bold text-ink">საჩივრები ({reports.length})</h2>
        {reports.length === 0 ? (
          <p className="mt-2 text-sm text-slate">ახალი საჩივარი არ არის.</p>
        ) : (
          <ul className="mt-3 divide-y divide-line text-sm">
            {reports.map((r) => (
              <li key={r.id} className="py-3">
                <p className="font-semibold text-ink">
                  {reasonLabels[r.reason] ?? r.reason} · {r.listing_id ? <Link className="underline underline-offset-4" href={routes.listing(r.listing_id)}>{r.listing_title}</Link> : <Link className="underline underline-offset-4" href={`/u/${r.target_user_id}`}>{r.target_user_name}</Link>}
                </p>
                <p className="mt-0.5 text-xs text-muted">გამგზავნი: {r.source === "ai" ? "AI-ის შემოწმება" : (r.reporter_name ?? "—")} · ამავე საჩივრების რაოდენობა: {r.reports_on_target} · {new Date(r.created_at).toLocaleString("ka-GE", { timeZone: "Asia/Tbilisi" })}</p>
                {r.details && <p className="mt-1 whitespace-pre-wrap break-words text-ink-soft">{r.details}</p>}
                <form action={resolveReport} className="mt-2 flex flex-wrap items-center gap-2">
                  <input type="hidden" name="reportId" value={r.id} />
                  <input name="note" maxLength={500} placeholder="შენიშვნა (არასავალდებულო)" className="h-9 min-w-0 flex-1 rounded-[var(--radius-control)] bg-paper px-2 text-sm ring-1 ring-line-strong" />
                  <button name="action" value="dismiss" className={buttonClasses({ variant: "secondary", size: "sm" })} type="submit">უარყოფა</button>
                  {r.listing_id && <button name="action" value="remove_listing" className={buttonClasses({ variant: "secondary", size: "sm" })} type="submit">განცხადების წაშლა</button>}
                  <button name="action" value="suspend_user" className={buttonClasses({ variant: "secondary", size: "sm" })} type="submit">მომხმარებლის შეჩერება</button>
                </form>
              </li>
            ))}
          </ul>
        )}
      </section>
      <section className="mt-8 rounded-2xl p-5 ring-1 ring-line" aria-labelledby="contact-title">
        <h2 id="contact-title" className="font-bold text-ink">შეტყობინებები საკონტაქტო ფორმიდან ({contactMessages.length})</h2>
        {contactMessages.length === 0 ? (
          <p className="mt-2 text-sm text-slate">ახალი შეტყობინება არ არის.</p>
        ) : (
          <ul className="mt-3 divide-y divide-line text-sm">
            {contactMessages.map((m) => (
              <li key={m.id} className="py-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-semibold text-ink">{m.name} · <a className="font-normal underline underline-offset-4" href={`mailto:${m.email}`}>{m.email}</a></span>
                  <time className="text-xs text-muted" dateTime={m.created_at}>{new Date(m.created_at).toLocaleString("ka-GE", { timeZone: "Asia/Tbilisi" })}</time>
                </div>
                <p className="mt-1 whitespace-pre-wrap break-words text-ink-soft">{m.message}</p>
                <form action={markContactHandled} className="mt-2"><input type="hidden" name="messageId" value={m.id} /><button className={buttonClasses({ variant: "secondary", size: "sm" })} type="submit">დამუშავებულია</button></form>
              </li>
            ))}
          </ul>
        )}
      </section>
      {params.updated === "1" && <div className="mt-6"><FormMessage tone="success">{t.adminPage.updated}</FormMessage></div>}
      {queryError && <div className="mt-6"><FormMessage tone="error">{queryError === "setup" ? t.adminPage.setupRequired : t.adminPage.updateError}</FormMessage></div>}
      {error ? (
        <div className="mt-6"><FormMessage tone="error">{t.adminPage.setupRequired}</FormMessage></div>
      ) : (
        <section className="mt-8 overflow-hidden rounded-2xl ring-1 ring-line" aria-labelledby="admin-users-title">
          <div className="flex items-center justify-between gap-4 border-b border-line bg-paper px-5 py-4">
            <h2 id="admin-users-title" className="flex items-center gap-2 font-bold text-ink">
              <UserRound className="size-5" aria-hidden="true" /> {t.adminPage.users}
            </h2>
            <span className="rounded-full bg-mist px-3 py-1 text-sm font-semibold text-slate">{profiles.length}</span>
          </div>
          {profiles.length === 0 ? (
            <p className="p-6 text-sm text-slate">{t.adminPage.empty}</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[900px] text-left text-sm">
                <thead className="bg-mist text-xs uppercase tracking-wide text-slate">
                  <tr>
                    <th scope="col" className="px-5 py-3">{t.adminPage.user}</th>
                    <th scope="col" className="px-5 py-3">{t.adminPage.phone}</th>
                    <th scope="col" className="px-5 py-3">{t.adminPage.city}</th>
                    <th scope="col" className="px-5 py-3">{t.adminPage.role}</th>
                    <th scope="col" className="px-5 py-3">{t.adminPage.status}</th>
                    <th scope="col" className="px-5 py-3">{t.adminPage.joined}</th>
                    <th scope="col" className="px-5 py-3">მომხმარებლის კაბინეტი</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {profiles.map((profile) => (
                    <tr key={profile.id} className="bg-paper align-middle">
                      <td className="px-5 py-4">
                        <Link href={routes.adminUser(profile.id)} className="font-semibold text-ink hover:text-saperavi hover:underline">{profile.full_name}</Link>
                        <p className="mt-0.5 text-xs text-slate">{profile.email ?? "—"}</p>
                      </td>
                      <td className="px-5 py-4 text-ink-soft">{profile.phone ?? "—"}</td>
                      <td className="px-5 py-4 text-ink-soft">{profile.city ?? "—"}</td>
                      <td className="px-5 py-4">
                        <span className={profile.role === "admin" ? "rounded-full bg-saperavi-tint px-2.5 py-1 text-xs font-bold text-saperavi" : "text-ink-soft"}>
                          {profile.role === "admin" ? t.adminPage.admin : t.adminPage.member}
                        </span>
                      </td>
                      <td className="px-5 py-4 text-ink-soft">{profile.is_suspended ? t.adminPage.suspended : t.adminPage.active}</td>
                      <td className="px-5 py-4 text-ink-soft">{profile.created_at ? dateFmt.format(new Date(profile.created_at)) : "—"}</td>
                      <td className="px-5 py-4">
                        <div className="flex flex-wrap items-center gap-2">
                          <Link href={routes.adminUser(profile.id)} className={buttonClasses({ variant: "secondary", size: "sm" })}>
                            <UserRound className="size-4" aria-hidden="true" /> კაბინეტის ნახვა
                          </Link>
                          {profile.role === "admin" ? (
                            <span className="text-xs text-muted">{t.adminPage.adminProtected}</span>
                          ) : (
                          <form action={setUserSuspension}>
                            <input type="hidden" name="userId" value={profile.id} />
                            <input type="hidden" name="suspended" value={String(!profile.is_suspended)} />
                            <button
                              type="submit"
                              className={buttonClasses({ variant: profile.is_suspended ? "primary" : "secondary", size: "sm" })}
                            >
                              {profile.is_suspended ? <UserRoundCheck className="size-4" aria-hidden="true" /> : <UserRoundX className="size-4" aria-hidden="true" />}
                              {profile.is_suspended ? t.adminPage.restore : t.adminPage.suspend}
                            </button>
                          </form>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      )}
    </div>
  );
}
