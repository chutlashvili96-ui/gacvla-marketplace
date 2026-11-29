import { redirect } from "next/navigation";
import type { ReactNode } from "react";
import { getCurrentUser } from "@/lib/auth/session";
import { routes } from "@/lib/routes";

/**
 * Renders children only for signed-in users; everyone else is sent to the
 * login page and brought back to `returnTo` afterwards. Use inside <Suspense>.
 */
export async function RequireUser({ returnTo, children }: { returnTo: string; children: ReactNode }) {
  const user = await getCurrentUser();
  if (!user) redirect(routes.loginThen(returnTo));
  return <>{children}</>;
}
