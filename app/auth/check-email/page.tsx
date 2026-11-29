import type { Metadata } from "next";
import Link from "next/link";
import { MailCheck } from "lucide-react";
import { Suspense } from "react";
import { AuthShell } from "@/components/auth/AuthShell";
import { defaultLocale, getDictionary } from "@/lib/i18n";
import { routes } from "@/lib/routes";

const t = getDictionary(defaultLocale);

export const metadata: Metadata = { title: t.auth.checkEmailTitle };

export default function CheckEmailPage({ searchParams }: PageProps<"/auth/check-email">) {
  return (
    <AuthShell
      t={t}
      title={t.auth.checkEmailTitle}
      footer={
        <Link href={routes.login} className="font-semibold text-saperavi hover:underline">
          {t.auth.backToLogin}
        </Link>
      }
    >
      <div className="flex gap-4 rounded-[var(--radius-card)] bg-free-tint p-5 text-free">
        <MailCheck className="size-6 shrink-0" aria-hidden="true" />
        <div className="space-y-2 text-[15px] leading-relaxed">
          <Suspense fallback={<p>{t.auth.checkEmailBodyNoAddress}</p>}>
            <CheckEmailText searchParams={searchParams} />
          </Suspense>
          <p className="text-[13.5px] text-free/80">{t.auth.checkEmailHint}</p>
        </div>
      </div>
    </AuthShell>
  );
}

async function CheckEmailText({ searchParams }: { searchParams: PageProps<"/auth/check-email">["searchParams"] }) {
  const { email } = await searchParams;
  const address = typeof email === "string" ? email.slice(0, 120) : "";
  return (
    <p>
      {address ? (
        <>
          {t.auth.checkEmailBody.split("{email}")[0]}
          <strong className="font-semibold">{address}</strong>
          {t.auth.checkEmailBody.split("{email}")[1]}
        </>
      ) : (
        t.auth.checkEmailBodyNoAddress
      )}
    </p>
  );
}
