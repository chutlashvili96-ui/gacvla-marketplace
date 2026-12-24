import { AdminFlag } from "@/components/layout/AdminFlag";
import Link from "next/link";
import { UserRound } from "lucide-react";
import { getCurrentUser } from "@/lib/auth/session";
import { routes } from "@/lib/routes";
import type { Dictionary } from "@/lib/i18n";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { UserMenu } from "./UserMenu";

/** Header account slot. Reads the session, so it renders inside <Suspense>. */
export async function AccountArea({ t }: { t: Dictionary }) {
  const user = await getCurrentUser();
  if (!user) return <GuestLinks t={t} />;

  // New messages from other people; any failure just hides the badge.
  let unread = 0;
  let alerts = 0;
  const supabase = await createSupabaseServerClient();
  if (supabase) {
    const { count } = await supabase.from("messages").select("id", { count: "exact", head: true }).is("read_at", null).neq("sender_id", user.id);
    unread = count ?? 0;
    const { count: alertCount } = await supabase.from("notifications").select("id", { count: "exact", head: true }).is("read_at", null);
    alerts = alertCount ?? 0;
  }

  return (
    <>
    {user.role === "admin" && <AdminFlag />}
    <UserMenu
      name={user.fullName}
      avatarUrl={user.avatarUrl}
      email={user.email}
      unread={unread}
      alerts={alerts}
      isAdmin={user.role === "admin"}
      adminLabel={t.accountPage.adminRole}
      labels={{ account: t.auth.account, favorites: t.header.favorites, logout: t.auth.logout, admin: t.adminPage.title }}
    />
    </>
  );
}

export function GuestLinks({ t }: { t: Dictionary }) {
  const link = "rounded-lg px-3 py-2 text-ink-soft transition-colors hover:bg-mist hover:text-ink";
  return (
    <>
      <div className="hidden items-center text-[14px] font-semibold sm:flex">
        <Link href={routes.login} className={link}>
          {t.header.login}
        </Link>
        <span className="h-4 w-px bg-line-strong" aria-hidden="true" />
        <Link href={routes.register} className={link}>
          {t.header.register}
        </Link>
      </div>
      <Link
        href={routes.login}
        aria-label={t.header.login}
        className="grid size-10 place-items-center rounded-full text-ink-soft hover:bg-mist sm:hidden"
      >
        <UserRound className="size-5" strokeWidth={1.9} />
      </Link>
    </>
  );
}
