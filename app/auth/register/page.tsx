import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { AuthShell, FormSkeleton } from "@/components/auth/AuthShell";
import { RegisterForm } from "@/components/auth/forms";
import { getCurrentUser } from "@/lib/auth/session";
import { defaultLocale, getDictionary } from "@/lib/i18n";
import { routes } from "@/lib/routes";

const t = getDictionary(defaultLocale);

export const metadata: Metadata = { title: t.auth.registerTitle };

export default function RegisterPage() {
  return (
    <AuthShell
      t={t}
      title={t.auth.registerTitle}
      lead={t.auth.registerLead}
      footer={
        <>
          {t.auth.haveAccount}{" "}
          <Link href={routes.login} className="font-semibold text-saperavi hover:underline">
            {t.header.login}
          </Link>
        </>
      }
    >
      <Suspense fallback={<FormSkeleton rows={5} />}>
        <RegisterGate />
      </Suspense>
    </AuthShell>
  );
}

async function RegisterGate() {
  if (await getCurrentUser()) redirect(routes.account);
  return <RegisterForm labels={t.auth} />;
}
