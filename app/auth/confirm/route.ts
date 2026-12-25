import { NextResponse, type NextRequest } from "next/server";
import type { EmailOtpType } from "@supabase/supabase-js";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { safeNextPath } from "@/lib/auth/redirects";

const EMAIL_OTP_TYPES: readonly string[] = ["signup", "invite", "magiclink", "recovery", "email_change", "email"];

function failure(origin: string) {
  return NextResponse.redirect(new URL("/auth/login?error=link", origin), 303);
}

function success(origin: string, next: string) {
  const target = new URL(next, origin);
  if (next === "/account") target.searchParams.set("notice", "email-confirmed");
  return NextResponse.redirect(target, 303);
}

/**
 * Landing URL for links in Supabase emails (signup confirmation, password recovery).
 *  - ?token_hash=…&type=…  (our email templates): the one-time token is NOT used on GET, because mail
 *    scanners and browser pre-loading open links before the person does and would burn it. The request is
 *    sent on to a page whose button posts back here.
 *  - ?code=…               (Supabase default PKCE redirect): exchanged right away.
 */
export async function GET(request: NextRequest) {
  const { searchParams, origin } = request.nextUrl;
  const tokenHash = searchParams.get("token_hash");
  const type = searchParams.get("type");
  const code = searchParams.get("code");
  const next = safeNextPath(searchParams.get("next"));

  if (tokenHash && type) {
    const target = new URL("/auth/continue", origin);
    target.searchParams.set("token_hash", tokenHash);
    target.searchParams.set("type", type);
    target.searchParams.set("next", next);
    return NextResponse.redirect(target);
  }

  if (code) {
    const supabase = await createSupabaseServerClient();
    if (supabase) {
      const { error } = await supabase.auth.exchangeCodeForSession(code);
      if (!error) return success(origin, next);
    }
  }
  return failure(origin);
}

/** The "continue" button: verifies the one-time token, opens the session and goes on to `next`. */
export async function POST(request: NextRequest) {
  const { origin } = request.nextUrl;
  const form = await request.formData();
  const tokenHash = form.get("token_hash");
  const type = form.get("type");
  const next = safeNextPath(form.get("next"));

  if (typeof tokenHash !== "string" || typeof type !== "string" || !EMAIL_OTP_TYPES.includes(type)) return failure(origin);

  const supabase = await createSupabaseServerClient();
  if (!supabase) return failure(origin);
  const { error } = await supabase.auth.verifyOtp({ type: type as EmailOtpType, token_hash: tokenHash });
  return error ? failure(origin) : success(origin, next);
}
