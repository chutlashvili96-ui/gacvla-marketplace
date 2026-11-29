import { NextResponse, type NextRequest } from "next/server";
import type { EmailOtpType } from "@supabase/supabase-js";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { safeNextPath } from "@/lib/auth/redirects";

/**
 * Landing URL for links in Supabase emails (signup confirmation, password
 * recovery). Supports both formats Supabase can send:
 *  - ?token_hash=…&type=…  (custom email templates — recommended)
 *  - ?code=…               (default PKCE redirect)
 * On success the user has a session cookie and is sent to `next`.
 */
export async function GET(request: NextRequest) {
  const { searchParams, origin } = request.nextUrl;
  const tokenHash = searchParams.get("token_hash");
  const type = searchParams.get("type") as EmailOtpType | null;
  const code = searchParams.get("code");
  const next = safeNextPath(searchParams.get("next"));

  const supabase = await createSupabaseServerClient();
  if (supabase) {
    let ok = false;
    if (tokenHash && type) {
      const { error } = await supabase.auth.verifyOtp({ type, token_hash: tokenHash });
      ok = !error;
    } else if (code) {
      const { error } = await supabase.auth.exchangeCodeForSession(code);
      ok = !error;
    }

    if (ok) {
      const target = new URL(next, origin);
      if (next === "/account") target.searchParams.set("notice", "email-confirmed");
      return NextResponse.redirect(target);
    }
  }

  return NextResponse.redirect(new URL("/auth/login?error=link", origin));
}
