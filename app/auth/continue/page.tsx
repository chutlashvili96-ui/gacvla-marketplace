import type { Metadata } from "next";
import { Suspense } from "react";
import { redirect } from "next/navigation";
import { AuthShell, FormSkeleton } from "@/components/auth/AuthShell";
import { defaultLocale, getDictionary } from "@/lib/i18n";
import { safeNextPath } from "@/lib/auth/redirects";
import { routes } from "@/lib/routes";

const t = getDictionary(defaultLocale);

export const metadata: Metadata = { title: t.auth.continueTitle, robots: { index: false, follow: false } };

/**
 * Step between an email link and /auth/confirm. The one-time token is only spent when the person presses the
 * button (a POST), so mail scanners and link pre-loaders cannot use it up.
 */
type SearchParams = Promise<Record<string, string | string[] | undefined>>;

export default function ContinuePage({ searchParams }: { searchParams: SearchParams }) {
  return (
    <AuthShell t={t} title={t.auth.continueTitle} lead={t.auth.continueLead}>
      <Suspense fallback={<FormSkeleton rows={0} />}>
        <ContinueForm searchParams={searchParams} />
      </Suspense>
    </AuthShell>
  );
}

async function ContinueForm({ searchParams }: { searchParams: SearchParams }) {
  const params = await searchParams;
  const tokenHash = typeof params.token_hash === "string" ? params.token_hash : "";
  const type = typeof params.type === "string" ? params.type : "";
  if (!tokenHash || !type) redirect(`${routes.login}?error=link`);
  const next = safeNextPath(typeof params.next === "string" ? params.next : undefined);
  return (
    <form method="post" action="/auth/confirm">
      <input type="hidden" name="token_hash" value={tokenHash} />
      <input type="hidden" name="type" value={type} />
      <input type="hidden" name="next" value={next} />
      <button type="submit" className="glass-btn inline-flex h-12 w-full items-center justify-center rounded-full text-[15px] font-semibold">
        {t.auth.continueButton}
      </button>
    </form>
  );
}
