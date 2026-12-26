"use server";

import { headers } from "next/headers";
import { siteUrl } from "@/lib/site-url";
import { redirect } from "next/navigation";
import type { AuthError } from "@supabase/supabase-js";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { safeNextPath } from "@/lib/auth/redirects";
import { flashAnalyticsEvent } from "@/lib/analytics/flash";
import { cities } from "@/lib/data/locations";
import { defaultLocale, getDictionary } from "@/lib/i18n";

const t = getDictionary(defaultLocale);
const e = t.auth.errors;

export interface AuthFormState {
  status: "idle" | "error" | "success";
  message?: string;
  fieldErrors?: Partial<Record<"fullName" | "email" | "phone" | "password" | "passwordConfirm", string>>;
  /** Echo back non-secret values so the form keeps them after an error. */
  values?: { email?: string; fullName?: string; phone?: string; city?: string };
}

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const str = (fd: FormData, key: string) => String(fd.get(key) ?? "").trim();

function authErrorMessage(error: AuthError | null | undefined): string {
  switch (error?.code) {
    case "invalid_credentials":
      return e.invalidCredentials;
    case "email_not_confirmed":
      return e.emailNotConfirmed;
    case "user_already_exists":
    case "email_exists":
      return e.userExists;
    case "weak_password":
      return e.weakPassword;
    case "same_password":
      return e.samePassword;
    case "over_email_send_rate_limit":
    case "over_request_rate_limit":
      return e.rateLimited;
    case "signup_disabled":
      return e.signupDisabled;
    case "email_address_invalid":
      return e.emailInvalid;
    case "session_not_found":
    case "session_expired":
      return e.sessionMissing;
    default:
      return e.unknown;
  }
}

/** Public origin for links in emails (works on Vercel previews too). */
async function siteOrigin() {
  if (process.env.NEXT_PUBLIC_SITE_URL || process.env.VERCEL_ENV === "production") return siteUrl();
  const h = await headers();
  const host = h.get("x-forwarded-host") ?? h.get("host") ?? "localhost:3000";
  const proto = h.get("x-forwarded-proto") ?? (host.startsWith("localhost") ? "http" : "https");
  return `${proto}://${host}`;
}

const notConfigured = (values?: AuthFormState["values"]): AuthFormState => ({
  status: "error",
  message: t.auth.notConfigured,
  values,
});

// --- Sign in ---------------------------------------------------------------

export async function signIn(_prev: AuthFormState, formData: FormData): Promise<AuthFormState> {
  const email = str(formData, "email").toLowerCase();
  const password = String(formData.get("password") ?? "");
  const next = safeNextPath(formData.get("next"));
  const values = { email };

  const fieldErrors: AuthFormState["fieldErrors"] = {};
  if (!EMAIL_RE.test(email)) fieldErrors.email = e.emailInvalid;
  if (!password) fieldErrors.password = e.required;
  if (Object.keys(fieldErrors).length) return { status: "error", fieldErrors, values };

  const supabase = await createSupabaseServerClient();
  if (!supabase) return notConfigured(values);

  const { data, error } = await supabase.auth.signInWithPassword({ email, password });
  if (error || !data.user) return { status: "error", message: authErrorMessage(error), values };

  const { data: profile } = await supabase
    .from("profiles")
    .select("is_suspended")
    .eq("id", data.user.id)
    .maybeSingle<{ is_suspended: boolean }>();

  if (profile?.is_suspended) {
    await supabase.auth.signOut();
    return { status: "error", message: e.suspended, values };
  }

  await flashAnalyticsEvent("login");
  redirect(next);
}

// --- Register --------------------------------------------------------------

export async function signUp(_prev: AuthFormState, formData: FormData): Promise<AuthFormState> {
  const fullName = str(formData, "fullName");
  const email = str(formData, "email").toLowerCase();
  const phone = str(formData, "phone");
  const password = String(formData.get("password") ?? "");
  const passwordConfirm = String(formData.get("passwordConfirm") ?? "");
  const citySlug = str(formData, "city");
  const values = { email, fullName, phone, city: citySlug };

  const fieldErrors: AuthFormState["fieldErrors"] = {};
  if (fullName.length < 2 || fullName.length > 60) fieldErrors.fullName = e.nameLength;
  if (!EMAIL_RE.test(email)) fieldErrors.email = e.emailInvalid;
  if (phone && (!/^[+0-9()\-\s]{6,32}$/.test(phone))) fieldErrors.phone = e.phoneInvalid;
  if (password.length < 8) fieldErrors.password = e.passwordShort;
  if (password !== passwordConfirm) fieldErrors.passwordConfirm = e.passwordMismatch;
  if (Object.keys(fieldErrors).length) return { status: "error", fieldErrors, values };

  const supabase = await createSupabaseServerClient();
  if (!supabase) return notConfigured(values);

  // profiles.city stores the Georgian city name (see supabase/migrations/0001).
  const city = cities.find((c) => c.slug === citySlug)?.name ?? "თბილისი";
  const origin = await siteOrigin();

  const { data, error } = await supabase.auth.signUp({
    email,
    password,
    options: {
      emailRedirectTo: `${origin}/auth/confirm?next=/account`,
      data: { full_name: fullName, city, phone: phone || null },
    },
  });
  if (error) return { status: "error", message: authErrorMessage(error), values };

  // For an address that is already registered Supabase answers with a look-alike user
  // that has no identities: no account was created, so nothing is counted.
  if (data.user?.identities?.length) await flashAnalyticsEvent("sign_up");

  // Email confirmation turned off in Supabase → the user is signed in already.
  if (data.session) redirect("/account");

  redirect(`/auth/check-email?email=${encodeURIComponent(email)}`);
}

// --- Forgot password -------------------------------------------------------

export async function requestPasswordReset(_prev: AuthFormState, formData: FormData): Promise<AuthFormState> {
  const email = str(formData, "email").toLowerCase();
  const values = { email };
  if (!EMAIL_RE.test(email)) return { status: "error", fieldErrors: { email: e.emailInvalid }, values };

  const supabase = await createSupabaseServerClient();
  if (!supabase) return notConfigured(values);

  const origin = await siteOrigin();
  const { error } = await supabase.auth.resetPasswordForEmail(email, {
    redirectTo: `${origin}/auth/confirm?next=/auth/update-password`,
  });

  // Rate limits are worth reporting; anything else gets the same neutral
  // answer so the form cannot be used to discover who has an account.
  if (error && (error.code === "over_email_send_rate_limit" || error.code === "over_request_rate_limit")) {
    return { status: "error", message: e.rateLimited, values };
  }
  return { status: "success", message: t.auth.resetSent, values };
}

// --- Set a new password (after the recovery link) ----------------------------

export async function updatePassword(_prev: AuthFormState, formData: FormData): Promise<AuthFormState> {
  const password = String(formData.get("password") ?? "");
  const passwordConfirm = String(formData.get("passwordConfirm") ?? "");

  const fieldErrors: AuthFormState["fieldErrors"] = {};
  if (password.length < 8) fieldErrors.password = e.passwordShort;
  if (password !== passwordConfirm) fieldErrors.passwordConfirm = e.passwordMismatch;
  if (Object.keys(fieldErrors).length) return { status: "error", fieldErrors };

  const supabase = await createSupabaseServerClient();
  if (!supabase) return notConfigured();

  const { data: claims } = await supabase.auth.getClaims();
  if (!claims?.claims?.sub) return { status: "error", message: e.sessionMissing };

  const { error } = await supabase.auth.updateUser({ password });
  if (error) return { status: "error", message: authErrorMessage(error) };

  redirect("/account?notice=password-updated");
}

// --- Sign out --------------------------------------------------------------

export async function signOut() {
  const supabase = await createSupabaseServerClient();
  await supabase?.auth.signOut();
  redirect("/");
}
