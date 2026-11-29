import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { AuthShell, FormSkeleton } from "@/components/auth/AuthShell";
import { LoginForm } from "@/components/auth/forms";
import { getCurrentUser } from "@/lib/auth/session";
import { safeNextPath } from "@/lib/auth/redirects";
import { defaultLocale, getDictionary } from "@/lib/i18n";
import { routes } from "@/lib/routes";

const t = getDictionary(defaultLocale);

export const metadata: Metadata = { title: t.auth.loginTitle };

export default function LoginPage({ searchParams }: PageProps<"/auth/login">) {
  return (
    <AuthShell
      t={t}
      title={t.auth.loginTitle}
      lead={t.auth.loginLead}
      footer={
        <>
          {t.auth.noAccount}{" "}
          <Link href={routes.register} className="font-semibold text-saperavi hover:underline">
            {t.header.register}
          </Link>
        </>
      }
    >
      <Suspense fallback={<FormSkeleton />}>
        <LoginGate searchParams={searchParams} />
      </Suspense>
    </AuthShell>
  );
}

async function LoginGate({ searchParams }: { searchParams: PageProps<"/auth/login">["searchParams"] }) {
  const params = await searchParams;
  const next = safeNextPath(params.next);

  if (await getCurrentUser()) redirect(next);

  const notice =
    params.error === "link"
      ? { tone: "error" as const, text: t.auth.errors.linkInvalid }
      : params.next
        ? { tone: "info" as const, text: t.auth.loginRequired }
        : undefined;

  return <LoginForm labels={t.auth} next={next} notice={notice} />;
}
