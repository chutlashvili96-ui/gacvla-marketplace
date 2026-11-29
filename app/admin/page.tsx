import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { ArrowLeft, ShieldCheck, UserRound, UserRoundCheck, UserRoundX } from "lucide-react";
import { setUserSuspension } from "@/app/admin/actions";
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
  if (error) console.error("Admin profile list failed:", error.code);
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
