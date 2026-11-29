import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { AuthShell, FormSkeleton } from "@/components/auth/AuthShell";
import { FormMessage } from "@/components/auth/fields";
import { UpdatePasswordForm } from "@/components/auth/forms";
import { getCurrentUser } from "@/lib/auth/session";
import { defaultLocale, getDictionary } from "@/lib/i18n";
import { routes } from "@/lib/routes";

const t = getDictionary(defaultLocale);

export const metadata: Metadata = { title: t.auth.updateTitle };

/** Reached from the recovery email via /auth/confirm, which signs the user in. */
export default function UpdatePasswordPage() {
  return (
    <AuthShell t={t} title={t.auth.updateTitle} lead={t.auth.updateLead}>
      <Suspense fallback={<FormSkeleton />}>
        <UpdatePasswordGate />
      </Suspense>
    </AuthShell>
  );
}

async function UpdatePasswordGate() {
  const user = await getCurrentUser();
  if (!user) {
    return (
      <div className="space-y-4">
        <FormMessage tone="error">{t.auth.errors.sessionMissing}</FormMessage>
        <Link href={routes.forgotPassword} className="inline-block text-[14px] font-semibold text-saperavi hover:underline">
          {t.auth.forgotTitle}
        </Link>
      </div>
    );
  }
  return <UpdatePasswordForm labels={t.auth} />;
}
