import type { Metadata } from "next";
import Link from "next/link";
import { AuthShell } from "@/components/auth/AuthShell";
import { ForgotPasswordForm } from "@/components/auth/forms";
import { defaultLocale, getDictionary } from "@/lib/i18n";
import { routes } from "@/lib/routes";

const t = getDictionary(defaultLocale);

export const metadata: Metadata = { title: t.auth.forgotTitle };

export default function ForgotPasswordPage() {
  return (
    <AuthShell
      t={t}
      title={t.auth.forgotTitle}
      lead={t.auth.forgotLead}
      footer={
        <Link href={routes.login} className="font-semibold text-saperavi hover:underline">
          {t.auth.backToLogin}
        </Link>
      }
    >
      <ForgotPasswordForm labels={t.auth} />
    </AuthShell>
  );
}
