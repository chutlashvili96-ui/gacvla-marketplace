import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { AdminTiles } from "@/components/admin/AdminTiles";
import { ArrowLeft, Bot, LayoutList, Flag, Pin, PinOff, Mail, ReceiptText, ScrollText, Search, ShieldCheck, SlidersHorizontal, UserRound, UserRoundCheck, UserRoundX, Users } from "lucide-react";
import { deleteAiKnowledge, ignoreAiQuestion, saveAiKnowledge } from "@/app/admin/ai-actions";
import { setListingPin } from "@/app/admin/listings/actions";
import { markContactHandled, resolveReport, resolveOrderReview, setUserSuspension } from "@/app/admin/actions";
import { AdminSection } from "@/components/admin/AdminSection";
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

const dateFmt = new Intl.DateTimeFormat("ka-GE", { day: "numeric", month: "short", year: "numeric", timeZone: "Asia/Tbilisi" });
const dateTimeFmt = new Intl.DateTimeFormat("ka-GE", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", timeZone: "Asia/Tbilisi" });

const reasonLabels: Record<string, string> = {
  prohibited: "აკრძალული ნივთი", scam: "თაღლითობა", spam: "სპამი", wrong_category: "არასწორი კატეგორია", offensive: "შეურაცხმყოფელი", other: "სხვა",
};
const auditLabels: Record<string, string> = {
  delete_listing: "განცხადება სამუდამოდ წაიშალა",
  report_dismiss: "საჩივარი უარყოფილია",
  report_resolve: "საჩივარი დამუშავებულია",
  report_remove_listing: "საჩივრის გამო განცხადება წაიშალა",
  report_suspend_user: "საჩივრის გამო მომხმარებელი შეჩერდა",
};

const USERS_PER_PAGE = 25;
const inputClass = "h-10 min-w-0 rounded-full bg-white/80 px-4 text-sm text-ink ring-1 ring-white outline-none focus:ring-2 focus:ring-saperavi";
const text = (v: string | string[] | undefined, max = 80) => (typeof v === "string" ? v.trim().slice(0, max) : "");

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

  const [profilesResult, settings, reviewResult, contactResult, reportResult, stats, auditResult, pinsResult, aiQuestionsResult, aiKnowledgeResult] = await Promise.all([
    supabase.rpc("admin_list_profiles"),
    getPlatformSettings(),
    supabase.rpc("admin_list_orders_needing_review"),
    supabase.from("contact_messages").select("id,name,email,message,created_at").eq("handled", false).order("created_at", { ascending: false }).limit(50),
    supabase.rpc("admin_list_reports", { p_status: "open" }),
    getAdminStats(supabase),
    supabase.from("admin_audit_log").select("id,action,target_type,target_id,note,created_at").order("created_at", { ascending: false }).limit(30),
    supabase.from("listings").select("id,listing_no,title,type,pinned_until").gt("pinned_until", new Date().toISOString()).order("pinned_until", { ascending: false }).limit(100),
    supabase.rpc("admin_list_ai_questions", { p_limit: 30 }),
    supabase.rpc("admin_list_ai_knowledge"),
  ]);
  const aiQuestions = (Array.isArray(aiQuestionsResult.data) ? aiQuestionsResult.data : []) as Array<{ id: string; question: string; times: number; last_seen: string }>;
  const aiKnowledge = (Array.isArray(aiKnowledgeResult.data) ? aiKnowledgeResult.data : []) as Array<{ id: string; question: string; answer: string; active: boolean; updated_at: string }>;
  const aiNotice = typeof params.ai === "string" ? params.ai : "";
  const pinned = (pinsResult.data ?? []) as Array<{ id: string; listing_no: number; title: string; type: string; pinned_until: string }>;
  const pinNotice = typeof params.pin === "string" ? params.pin : "";
  if (profilesResult.error) logError("Admin profile list failed", profilesResult.error);
  const reviewOrders = (Array.isArray(reviewResult.data) ? reviewResult.data : []) as Array<{ id: string; listing_id: string; listing_title: string; status: string; amount_gel: number; refunded_gel: number; created_at: string }>;
  const contactMessages = (contactResult.data ?? []) as Array<{ id: string; name: string; email: string; message: string; created_at: string }>;
  const reports = (Array.isArray(reportResult.data) ? reportResult.data : []) as Array<{ id: string; reason: string; details: string | null; created_at: string; listing_id: string | null; listing_title: string | null; target_user_id: string | null; target_user_name: string | null; reporter_name: string | null; reports_on_target: number; source: string }>;
  const auditRows = (auditResult.data ?? []) as Array<{ id: string; action: string; target_type: string | null; target_id: string | null; note: string | null; created_at: string }>;
  const allProfiles = (Array.isArray(profilesResult.data) ? profilesResult.data : []) as AdminProfile[];

  // Users: search, filters and paging (all in the address, so a view can be bookmarked).
  const uq = text(params.uq).toLowerCase();
  const urole = text(params.urole, 10);
  const ustatus = text(params.ustatus, 10);
  const upage = /^\d{1,4}$/.test(text(params.upage, 4)) ? Math.max(1, Number(text(params.upage, 4))) : 1;
  const filtering = Boolean(uq || urole || ustatus);
  const profiles = allProfiles
    .filter((p) => !uq || [p.full_name, p.email, p.phone].filter(Boolean).join(" ").toLowerCase().includes(uq))
    .filter((p) => !urole || p.role === urole)
    .filter((p) => !ustatus || (ustatus === "suspended") === p.is_suspended);
  const userPages = Math.max(1, Math.ceil(profiles.length / USERS_PER_PAGE));
  const shownProfiles = profiles.slice((upage - 1) * USERS_PER_PAGE, upage * USERS_PER_PAGE);
  const userQuery = (page: number) => {
    const q = new URLSearchParams();
    if (uq) q.set("uq", uq);
    if (urole) q.set("urole", urole);
    if (ustatus) q.set("ustatus", ustatus);
    if (page > 1) q.set("upage", String(page));
    return `${routes.admin}${q.size ? `?${q}` : ""}`;
  };

  const settingsNotice = typeof params.settings === "string" ? params.settings : "";
  const queryError = typeof params.error === "string" ? params.error : "";
  const waiting = reports.length + contactMessages.length + reviewOrders.length;

  return (
    <div>
      <Link href={routes.account} className="inline-flex items-center gap-2 text-sm font-semibold text-slate hover:text-ink">
        <ArrowLeft className="size-4" aria-hidden="true" /> {t.adminPage.back}
      </Link>
      <header className="surface mt-6 flex flex-wrap items-center justify-between gap-4 rounded-[32px] bg-[linear-gradient(135deg,rgb(154_233_228/0.45),rgb(217_210_255/0.45))] p-5 sm:p-7">
        <div className="flex items-center gap-3">
          <span className="grid size-14 place-items-center rounded-3xl bg-white/70 text-ink shadow-soft">
            <ShieldCheck className="size-6" aria-hidden="true" />
          </span>
          <div>
            <h1 className="type-display text-3xl text-ink">{t.adminPage.title}</h1>
            <p className="text-sm text-slate">{waiting ? `დამუშავებას ელოდება: ${waiting}` : "დასამუშავებელი არაფერია"}</p>
          </div>
        </div>
        <Link href={routes.adminListings} target="_blank" className={`${buttonClasses({ variant: "primary" })} gap-2`}><LayoutList className="size-4" aria-hidden="true" /> განცხადებების ცხრილი ↗</Link>
      </header>

      {params.updated === "1" && <div className="mt-6"><FormMessage tone="success">{t.adminPage.updated}</FormMessage></div>}
      {queryError && <div className="mt-6"><FormMessage tone="error">{queryError === "setup" ? t.adminPage.setupRequired : t.adminPage.updateError}</FormMessage></div>}
      {settingsNotice === "saved" && <div className="mt-6"><FormMessage tone="success">პარამეტრები შენახულია.</FormMessage></div>}
      {settingsNotice && settingsNotice !== "saved" && <div className="mt-6"><FormMessage tone="error">{settingsNotice === "setup" ? "ჯერ გაუშვი supabase/migrations/0007_launch_mode.sql Supabase-ში." : settingsNotice === "invalid" ? "მონიშნე მინიმუმ ერთი ტიპი; გადახდებისთვის „იყიდება“ აუცილებელია." : "პარამეტრები ვერ შეინახა."}</FormMessage></div>}

      

      <AdminTiles
        initial={settingsNotice ? "settings" : pinNotice ? "pins" : aiNotice ? "ai" : filtering || Boolean(queryError) || params.updated === "1" ? "users" : reports.length > 0 ? "reports" : contactMessages.length > 0 ? "contact" : reviewOrders.length > 0 ? "orders" : "users"}
        tiles={[
          { id: "reports", label: "საჩივრები", value: reports.length, icon: <Flag className="size-5" />, rgb: "255 205 220", attention: reports.length > 0 },
          { id: "contact", label: "შეტყობინებები", value: contactMessages.length, icon: <Mail className="size-5" />, rgb: "243 213 78", attention: contactMessages.length > 0 },
          ...(reviewOrders.length > 0 ? [{ id: "orders", label: "შეკვეთები გადასახედად", value: reviewOrders.length, icon: <ReceiptText className="size-5" />, rgb: "255 190 150", attention: true }] : []),
          { id: "pins", label: "აპინული განცხადებები", value: pinned.length, icon: <Pin className="size-5" />, rgb: "217 210 255" },
          { id: "ai", label: "AI ჩათის ცოდნა", value: aiQuestions.length, icon: <Bot className="size-5" />, rgb: "255 225 170", attention: aiQuestions.length > 0 },
          { id: "users", label: t.adminPage.users, value: allProfiles.length, icon: <Users className="size-5" />, rgb: "154 233 228" },
          { id: "settings", label: "პარამეტრები", value: "⚙", icon: <SlidersHorizontal className="size-5" />, rgb: "200 230 255" },
          { id: "audit", label: "ქმედებების ჟურნალი", value: auditRows.length, icon: <ScrollText className="size-5" />, rgb: "217 210 255" },
        ]}
      />

      <section className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6" aria-label="სტატისტიკა">
        {stats.filter(([label]) => label !== "მომხმარებელი სულ").map(([label, value]) => (
          <div key={label} className="surface rounded-[22px] p-4">
            <p className="text-2xl font-bold text-ink">{value ?? "—"}</p>
            <p className="mt-1 text-xs text-slate">{label}</p>
          </div>
        ))}
      </section>

      <div className="mt-6 space-y-4">
        <AdminSection id="reports" rgb="255 205 220" title="საჩივრები" icon={<Flag className="size-5" />} count={reports.length} attention={reports.length > 0} defaultOpen={reports.length > 0}>
          {reports.length === 0 ? (
            <p className="text-sm text-slate">ახალი საჩივარი არ არის.</p>
          ) : (
            <ul className="divide-y divide-line text-sm">
              {reports.map((r) => (
                <li key={r.id} className="py-4 first:pt-0 last:pb-0">
                  <p className="font-semibold text-ink">
                    {reasonLabels[r.reason] ?? r.reason} · {r.listing_id ? <Link className="underline underline-offset-4" href={routes.listing(r.listing_id)}>{r.listing_title}</Link> : <Link className="underline underline-offset-4" href={`/u/${r.target_user_id}`}>{r.target_user_name}</Link>}
                  </p>
                  <p className="mt-0.5 text-xs text-muted">გამგზავნი: {r.source === "ai" ? "AI-ის შემოწმება" : (r.reporter_name ?? "—")} · ამავე ობიექტზე საჩივრები: {r.reports_on_target} · {dateTimeFmt.format(new Date(r.created_at))}</p>
                  {r.details && <p className="mt-1 whitespace-pre-wrap break-words text-ink-soft">{r.details}</p>}
                  <form action={resolveReport} className="mt-2 flex flex-wrap items-center gap-2">
                    <input type="hidden" name="reportId" value={r.id} />
                    <input name="note" maxLength={500} placeholder="შენიშვნა (არასავალდებულო)" className={`${inputClass} flex-1`} />
                    <button name="action" value="dismiss" className={buttonClasses({ variant: "secondary", size: "sm" })} type="submit">უარყოფა</button>
                    {r.listing_id && <button name="action" value="remove_listing" className={`${buttonClasses({ variant: "secondary", size: "sm" })} glass-btn-red`} type="submit">განცხადების წაშლა</button>}
                    <button name="action" value="suspend_user" className={`${buttonClasses({ variant: "secondary", size: "sm" })} glass-btn-red`} type="submit">მომხმარებლის შეჩერება</button>
                  </form>
                </li>
              ))}
            </ul>
          )}
        </AdminSection>

        <AdminSection id="contact" rgb="243 213 78" title="შეტყობინებები საკონტაქტო ფორმიდან" icon={<Mail className="size-5" />} count={contactMessages.length} attention={contactMessages.length > 0} defaultOpen={contactMessages.length > 0}>
          {contactMessages.length === 0 ? (
            <p className="text-sm text-slate">ახალი შეტყობინება არ არის.</p>
          ) : (
            <ul className="divide-y divide-line text-sm">
              {contactMessages.map((m) => (
                <li key={m.id} className="py-4 first:pt-0 last:pb-0">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-semibold text-ink">{m.name} · <a className="font-normal underline underline-offset-4" href={`mailto:${m.email}`}>{m.email}</a></span>
                    <time className="text-xs text-muted" dateTime={m.created_at}>{dateTimeFmt.format(new Date(m.created_at))}</time>
                  </div>
                  <p className="mt-1 whitespace-pre-wrap break-words text-ink-soft">{m.message}</p>
                  <form action={markContactHandled} className="mt-2"><input type="hidden" name="messageId" value={m.id} /><button className={buttonClasses({ variant: "secondary", size: "sm" })} type="submit">დამუშავებულია</button></form>
                </li>
              ))}
            </ul>
          )}
        </AdminSection>

        {reviewOrders.length > 0 && (
          <AdminSection id="orders" rgb="243 213 78" title="შეკვეთები ხელით გადასახედად" icon={<ReceiptText className="size-5" />} count={reviewOrders.length} attention defaultOpen>
            <p className="text-sm text-slate">მაგ.: დაგვიანებული გადახდა უკვე სხვაზე გაცემულ ნივთზე, ან ნაწილობრივი დაბრუნება გადარიცხვის შემდეგ.</p>
            <ul className="mt-3 divide-y divide-line text-sm">
              {reviewOrders.map((order) => (
                <li key={order.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
                  <span><Link href={routes.listing(order.listing_id)} className="font-semibold text-ink hover:underline">{order.listing_title}</Link> · {order.amount_gel} ₾ · {order.status}{order.refunded_gel > 0 ? ` · დაბრუნებული ${order.refunded_gel} ₾` : ""}</span>
                  <form action={resolveOrderReview}><input type="hidden" name="orderId" value={order.id} /><button className={buttonClasses({ variant: "secondary", size: "sm" })} type="submit">დამუშავებულია</button></form>
                </li>
              ))}
            </ul>
          </AdminSection>
        )}

        <AdminSection id="pins" rgb="217 210 255" title="აპინული (გამორჩეული) განცხადებები" icon={<Pin className="size-5" />} count={pinned.length} defaultOpen={Boolean(pinNotice)}>
          {pinNotice && (
            <div className="mb-4">
              <FormMessage tone={pinNotice === "pinned" || pinNotice === "removed" ? "success" : "error"}>
                {pinNotice === "pinned" ? "განცხადება აპინულია." : pinNotice === "removed" ? "აპინვა მოიხსნა." : pinNotice === "notfound" ? "ასეთი ნომრის განცხადება ვერ მოიძებნა." : pinNotice === "inactive" ? "აპინვა მხოლოდ აქტიურ განცხადებაზეა შესაძლებელი." : "ვერ შესრულდა."}
              </FormMessage>
            </div>
          )}
          <form action={setListingPin} className="flex flex-wrap items-center gap-2">
            <input type="hidden" name="returnTo" value="/admin?x=1" />
            <label className="sr-only" htmlFor="pin-no">განცხადების ნომერი</label>
            <input id="pin-no" name="listingNo" inputMode="numeric" pattern="\d{1,12}" required placeholder="განცხადების № (მაგ. 1016)" className={`${inputClass} w-56`} />
            <label className="sr-only" htmlFor="pin-new-days">ვადა</label>
            <select id="pin-new-days" name="days" defaultValue="7" className={inputClass}>
              <option value="7">7 დღე</option><option value="14">14 დღე</option><option value="30">30 დღე</option><option value="60">60 დღე</option>
            </select>
            <button type="submit" className="glass-btn inline-flex h-10 items-center gap-1 rounded-full px-4 text-sm font-semibold"><Pin className="size-4" aria-hidden="true" />აპინვა ნომრით</button>
          </form>
          {pinned.length === 0 ? (
            <p className="mt-4 text-sm text-slate">ამჟამად აპინული განცხადება არ არის.</p>
          ) : (
            <ul className="mt-4 divide-y divide-white/70">
              {pinned.map((p) => (
                <li key={p.id} className="flex flex-wrap items-center gap-3 py-3">
                  <div className="min-w-0 flex-1">
                    <Link href={routes.listing(p.id)} target="_blank" className="block truncate font-semibold text-ink hover:underline">№ {p.listing_no} · {p.title}</Link>
                    <p className="text-xs text-slate">აპინულია {dateTimeFmt.format(new Date(p.pinned_until))}-მდე</p>
                  </div>
                  <form action={setListingPin} className="flex flex-wrap items-center gap-2">
                    <input type="hidden" name="listingId" value={p.id} />
                    <input type="hidden" name="returnTo" value="/admin?x=1" />
                    <select name="days" defaultValue="7" aria-label="ვადა" className={inputClass}>
                      <option value="7">7 დღე</option><option value="14">14 დღე</option><option value="30">30 დღე</option><option value="60">60 დღე</option>
                    </select>
                    <button type="submit" className="glass-btn inline-flex h-10 items-center rounded-full px-4 text-sm font-semibold">ვადის განახლება</button>
                    <button type="submit" name="unpin" value="1" className="glass-btn glass-btn-red inline-flex h-10 items-center gap-1 rounded-full px-4 text-sm font-semibold"><PinOff className="size-4" aria-hidden="true" />მოხსნა</button>
                  </form>
                </li>
              ))}
            </ul>
          )}
        </AdminSection>

        <AdminSection id="ai" rgb="255 225 170" title="AI ჩათის ცოდნა" icon={<Bot className="size-5" />} count={aiQuestions.length} defaultOpen={Boolean(aiNotice)}>
          {aiNotice && (
            <div className="mb-4">
              <FormMessage tone={["saved", "deleted", "ignored"].includes(aiNotice) ? "success" : "error"}>
                {aiNotice === "saved" ? "პასუხი შენახულია. ჩათი მას მომდევნო კითხვებზე გამოიყენებს." : aiNotice === "deleted" ? "ჩანაწერი წაიშალა." : aiNotice === "ignored" ? "კითხვა გამოტოვებულია." : aiNotice === "invalid" ? "შეავსე კითხვაც და პასუხიც (მინიმუმ 3 სიმბოლო)." : "ვერ შესრულდა. გადაამოწმე, გაშვებულია თუ არა მიგრაცია 0034."}
              </FormMessage>
            </div>
          )}
          <p className="text-sm text-slate">ჩათი თავისით არაფერს ისწავლის: მხოლოდ ის პასუხები გამოიყენება, რომლებიც აქ შეინახე. კითხვები ინახება ანონიმურად (ელ-ფოსტა, ტელეფონი, ბმულები და გრძელი ციფრები ამოღებულია) და 90 დღეში იშლება.</p>

          <h3 className="mt-5 text-[15px] font-bold text-ink">ხშირი კითხვები, რომლებსაც ჯერ პასუხი არ აქვს</h3>
          {aiQuestions.length === 0 ? (
            <p className="mt-2 text-sm text-slate">ახალი კითხვა ჯერ არ არის.</p>
          ) : (
            <ul className="mt-2 space-y-3">
              {aiQuestions.map((q) => (
                <li key={q.id} className="rounded-2xl bg-white/60 p-3">
                  <p className="text-sm font-semibold text-ink">{q.question} <span className="ml-1 rounded-full bg-white px-2 py-0.5 text-xs font-bold text-slate">{q.times}×</span></p>
                  <form action={saveAiKnowledge} className="mt-2 grid gap-2">
                    <input type="hidden" name="fromQuestion" value={q.id} />
                    <input type="hidden" name="question" value={q.question} />
                    <label className="sr-only" htmlFor={`ai-a-${q.id}`}>პასუხი</label>
                    <textarea id={`ai-a-${q.id}`} name="answer" required minLength={3} maxLength={1200} rows={2} placeholder="დაწერე პასუხი ჩათისთვის…" className="rounded-2xl bg-white/80 px-4 py-2 text-sm text-ink ring-1 ring-white outline-none focus:ring-2 focus:ring-saperavi" />
                    <div className="flex flex-wrap gap-2">
                      <button type="submit" className="glass-btn inline-flex h-9 items-center rounded-full px-4 text-sm font-semibold">შენახვა</button>
                      <button type="submit" formAction={ignoreAiQuestion} formNoValidate name="id" value={q.id} className="glass-btn glass-btn-white inline-flex h-9 items-center rounded-full px-4 text-sm font-semibold">გამოტოვება</button>
                    </div>
                  </form>
                </li>
              ))}
            </ul>
          )}

          <h3 className="mt-6 text-[15px] font-bold text-ink">ახალი პასუხის დამატება</h3>
          <form action={saveAiKnowledge} className="mt-2 grid gap-2">
            <label className="sr-only" htmlFor="ai-new-q">კითხვა</label>
            <input id="ai-new-q" name="question" required minLength={3} maxLength={300} placeholder="კითხვა (მაგ.: რამდენი ხანი რჩება განცხადება საიტზე?)" className={inputClass} />
            <label className="sr-only" htmlFor="ai-new-a">პასუხი</label>
            <textarea id="ai-new-a" name="answer" required minLength={3} maxLength={1200} rows={3} placeholder="პასუხი" className="rounded-2xl bg-white/80 px-4 py-2 text-sm text-ink ring-1 ring-white outline-none focus:ring-2 focus:ring-saperavi" />
            <div><button type="submit" className="glass-btn inline-flex h-10 items-center rounded-full px-4 text-sm font-semibold">დამატება</button></div>
          </form>

          <h3 className="mt-6 text-[15px] font-bold text-ink">შენახული პასუხები ({aiKnowledge.length})</h3>
          {aiKnowledge.length === 0 ? (
            <p className="mt-2 text-sm text-slate">ჯერ არ არის.</p>
          ) : (
            <ul className="mt-2 space-y-3">
              {aiKnowledge.map((k) => (
                <li key={k.id} className="rounded-2xl bg-white/60 p-3">
                  <form action={saveAiKnowledge} className="grid gap-2">
                    <input type="hidden" name="id" value={k.id} />
                    <input type="hidden" name="activeSent" value="1" />
                    <label className="sr-only" htmlFor={`ai-q-${k.id}`}>კითხვა</label>
                    <input id={`ai-q-${k.id}`} name="question" defaultValue={k.question} required minLength={3} maxLength={300} className={inputClass} />
                    <label className="sr-only" htmlFor={`ai-ans-${k.id}`}>პასუხი</label>
                    <textarea id={`ai-ans-${k.id}`} name="answer" defaultValue={k.answer} required minLength={3} maxLength={1200} rows={3} className="rounded-2xl bg-white/80 px-4 py-2 text-sm text-ink ring-1 ring-white outline-none focus:ring-2 focus:ring-saperavi" />
                    <div className="flex flex-wrap items-center gap-2">
                      <label className="flex items-center gap-2 text-sm text-ink"><input type="checkbox" name="active" value="on" defaultChecked={k.active} className="size-4" />ჩართულია</label>
                      <button type="submit" className="glass-btn inline-flex h-9 items-center rounded-full px-4 text-sm font-semibold">შენახვა</button>
                      <button type="submit" formAction={deleteAiKnowledge} formNoValidate className="glass-btn glass-btn-red inline-flex h-9 items-center rounded-full px-4 text-sm font-semibold">წაშლა</button>
                    </div>
                  </form>
                </li>
              ))}
            </ul>
          )}
        </AdminSection>

        <AdminSection id="users" rgb="154 233 228" title={t.adminPage.users} icon={<Users className="size-5" />} count={filtering ? `${profiles.length} / ${allProfiles.length}` : allProfiles.length} defaultOpen={filtering || Boolean(queryError) || params.updated === "1"}>
          <form action={routes.admin} className="flex flex-wrap items-end gap-3">
            <label className="min-w-48 flex-1 text-xs font-semibold text-slate">
              <span className="mb-1 block">ძებნა (სახელი, ელ-ფოსტა, ტელეფონი)</span>
              <span className="relative block"><Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted" aria-hidden="true" /><input name="uq" defaultValue={uq} maxLength={80} className={`${inputClass} w-full pl-9 font-normal`} /></span>
            </label>
            <label className="text-xs font-semibold text-slate"><span className="mb-1 block">როლი</span>
              <select name="urole" defaultValue={urole} className={`${inputClass} font-normal`}><option value="">ყველა</option><option value="user">{t.adminPage.member}</option><option value="admin">{t.adminPage.admin}</option></select>
            </label>
            <label className="text-xs font-semibold text-slate"><span className="mb-1 block">სტატუსი</span>
              <select name="ustatus" defaultValue={ustatus} className={`${inputClass} font-normal`}><option value="">ყველა</option><option value="active">{t.adminPage.active}</option><option value="suspended">{t.adminPage.suspended}</option></select>
            </label>
            <button type="submit" className={buttonClasses({ variant: "primary", size: "sm" })}>ძებნა</button>
            {filtering && <Link href={routes.admin} className={buttonClasses({ variant: "secondary", size: "sm" })}>გასუფთავება</Link>}
          </form>

          {profilesResult.error ? (
            <div className="mt-5"><FormMessage tone="error">{t.adminPage.setupRequired}</FormMessage></div>
          ) : shownProfiles.length === 0 ? (
            <p className="mt-5 text-sm text-slate">{filtering ? "ასეთი მომხმარებელი ვერ მოიძებნა." : t.adminPage.empty}</p>
          ) : (
            <div className="mt-5 overflow-x-auto rounded-[22px] bg-white/60 ring-1 ring-white/80">
              <table className="w-full min-w-[860px] text-left text-sm">
                <thead className="bg-white/60 text-xs uppercase tracking-wide text-slate">
                  <tr>
                    <th scope="col" className="px-4 py-3">{t.adminPage.user}</th>
                    <th scope="col" className="px-4 py-3">{t.adminPage.phone}</th>
                    <th scope="col" className="px-4 py-3">{t.adminPage.city}</th>
                    <th scope="col" className="px-4 py-3">{t.adminPage.role}</th>
                    <th scope="col" className="px-4 py-3">{t.adminPage.status}</th>
                    <th scope="col" className="px-4 py-3">{t.adminPage.joined}</th>
                    <th scope="col" className="px-4 py-3">{t.adminPage.action}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/70">
                  {shownProfiles.map((profile) => (
                    <tr key={profile.id} className="align-middle transition-colors hover:bg-white/60">
                      <td className="px-4 py-3">
                        <Link href={routes.adminUser(profile.id)} className="font-semibold text-ink hover:text-saperavi hover:underline">{profile.full_name}</Link>
                        <p className="mt-0.5 text-xs text-slate">{profile.email ?? "—"}</p>
                      </td>
                      <td className="px-4 py-3 text-ink-soft">{profile.phone ?? "—"}</td>
                      <td className="px-4 py-3 text-ink-soft">{profile.city ?? "—"}</td>
                      <td className="px-4 py-3">
                        <span className={profile.role === "admin" ? "rounded-full bg-saperavi-tint px-2.5 py-1 text-xs font-bold text-saperavi" : "text-ink-soft"}>{profile.role === "admin" ? t.adminPage.admin : t.adminPage.member}</span>
                      </td>
                      <td className="px-4 py-3"><span className={profile.is_suspended ? "rounded-full bg-danger-tint px-2.5 py-1 text-xs font-bold text-danger" : "text-ink-soft"}>{profile.is_suspended ? t.adminPage.suspended : t.adminPage.active}</span></td>
                      <td className="px-4 py-3 text-ink-soft">{profile.created_at ? dateFmt.format(new Date(profile.created_at)) : "—"}</td>
                      <td className="px-4 py-3">
                        <div className="flex flex-wrap items-center gap-2">
                          <Link href={routes.adminUser(profile.id)} className={buttonClasses({ variant: "secondary", size: "sm" })}><UserRound className="size-4" aria-hidden="true" /> კაბინეტი</Link>
                          <Link href={`${routes.adminListings}?owner_id=${profile.id}`} target="_blank" className={buttonClasses({ variant: "secondary", size: "sm" })}>განცხადებები ↗</Link>
                          {profile.role === "admin" ? (
                            <span className="text-xs text-muted">{t.adminPage.adminProtected}</span>
                          ) : (
                            <form action={setUserSuspension}>
                              <input type="hidden" name="userId" value={profile.id} />
                              <input type="hidden" name="suspended" value={String(!profile.is_suspended)} />
                              <button type="submit" className={buttonClasses({ variant: profile.is_suspended ? "primary" : "secondary", size: "sm" })}>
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
          {userPages > 1 && (
            <nav className="mt-4 flex items-center justify-between gap-3 text-sm" aria-label="მომხმარებლების გვერდები">
              {upage > 1 ? <Link href={userQuery(upage - 1)} className={buttonClasses({ variant: "secondary", size: "sm" })}>წინა</Link> : <span />}
              <span className="text-slate">{upage} / {userPages}</span>
              {upage < userPages ? <Link href={userQuery(upage + 1)} className={buttonClasses({ variant: "secondary", size: "sm" })}>შემდეგი</Link> : <span />}
            </nav>
          )}
        </AdminSection>

        <AdminSection id="settings" rgb="200 230 255" title="პლატფორმის პარამეტრები" icon={<SlidersHorizontal className="size-5" />} defaultOpen={Boolean(settingsNotice)}>
          <PlatformSettingsForm settings={settings} />
        </AdminSection>

        <AdminSection id="audit" rgb="217 210 255" title="ადმინისტრატორების ქმედებების ჟურნალი" icon={<ScrollText className="size-5" />} count={auditRows.length}>
          {auditRows.length === 0 ? (
            <p className="text-sm text-slate">ჩანაწერი ჯერ არ არის.</p>
          ) : (
            <ul className="divide-y divide-line text-sm">
              {auditRows.map((row) => (
                <li key={row.id} className="py-2.5 first:pt-0 last:pb-0">
                  <div className="flex flex-wrap items-baseline justify-between gap-2">
                    <span className="font-semibold text-ink">{auditLabels[row.action] ?? row.action}</span>
                    <time className="text-xs text-muted" dateTime={row.created_at}>{dateTimeFmt.format(new Date(row.created_at))}</time>
                  </div>
                  {row.note && <p className="mt-0.5 break-words text-xs text-slate">{row.note}</p>}
                </li>
              ))}
            </ul>
          )}
          <p className="mt-4 text-xs text-muted">ნაჩვენებია ბოლო 30 ქმედება.</p>
        </AdminSection>
      </div>
    </div>
  );
}
