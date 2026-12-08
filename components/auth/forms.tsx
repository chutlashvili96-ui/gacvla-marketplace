"use client";

import Link from "next/link";
import { useActionState } from "react";
import {
  requestPasswordReset,
  signIn,
  signUp,
  updatePassword,
  type AuthFormState,
} from "@/app/auth/actions";
import { cities } from "@/lib/data/locations";
import { routes } from "@/lib/routes";
import type { Dictionary } from "@/lib/i18n";
import { Field, FormMessage, PasswordField, SubmitButton } from "./fields";
import { Select } from "@/components/ui/Select";

type Labels = Dictionary["auth"];
const initial: AuthFormState = { status: "idle" };

export function LoginForm({ labels, next, notice }: { labels: Labels; next?: string; notice?: { tone: "error" | "success" | "info"; text: string } }) {
  const [state, action] = useActionState(signIn, initial);
  return (
    <form action={action} noValidate className="space-y-4">
      {state.message ? (
        <FormMessage tone="error">{state.message}</FormMessage>
      ) : (
        notice && <FormMessage tone={notice.tone}>{notice.text}</FormMessage>
      )}
      {next && <input type="hidden" name="next" value={next} />}
      <Field
        label={labels.email}
        name="email"
        type="email"
        autoComplete="email"
        inputMode="email"
        required
        defaultValue={state.values?.email}
        error={state.fieldErrors?.email}
      />
      <div>
        <PasswordField
          label={labels.password}
          name="password"
          autoComplete="current-password"
          required
          error={state.fieldErrors?.password}
          showLabel={labels.showPassword}
          hideLabel={labels.hidePassword}
        />
        <div className="mt-2 text-right">
          <Link href={routes.forgotPassword} className="text-[13.5px] font-semibold text-exchange hover:underline">
            {labels.forgotLink}
          </Link>
        </div>
      </div>
      <SubmitButton pendingLabel={labels.pending}>{labels.submitLogin}</SubmitButton>
    </form>
  );
}

export function RegisterForm({ labels }: { labels: Labels }) {
  const [state, action] = useActionState(signUp, initial);
  return (
    <form action={action} noValidate className="space-y-4">
      {state.message && <FormMessage tone="error">{state.message}</FormMessage>}
      <Field
        label={labels.fullName}
        name="fullName"
        autoComplete="name"
        required
        maxLength={60}
        defaultValue={state.values?.fullName}
        error={state.fieldErrors?.fullName}
      />
      <Field
        label={labels.email}
        name="email"
        type="email"
        autoComplete="email"
        inputMode="email"
        required
        defaultValue={state.values?.email}
        error={state.fieldErrors?.email}
      />
      <Field
        label={labels.phone}
        name="phone"
        type="tel"
        autoComplete="tel"
        inputMode="tel"
        maxLength={32}
        defaultValue={state.values?.phone}
        error={state.fieldErrors?.phone}
      />
      <div>
        <label htmlFor="f-city" className="mb-1.5 block text-[13.5px] font-semibold text-ink-soft">
          {labels.city}
        </label>
        <Select
          id="f-city"
          name="city"
          defaultValue={state.values?.city ?? "tbilisi"}
          className="h-12 w-full rounded-[var(--radius-control)] bg-paper px-3.5 text-left text-[15px] text-ink ring-1 ring-inset ring-line hover:ring-line-strong"
        >
          {cities.map((c) => (
            <option key={c.slug} value={c.slug}>
              {c.name}
            </option>
          ))}
        </Select>
      </div>
      <PasswordField
        label={labels.password}
        name="password"
        autoComplete="new-password"
        required
        minLength={8}
        hint={labels.passwordHint}
        error={state.fieldErrors?.password}
        showLabel={labels.showPassword}
        hideLabel={labels.hidePassword}
      />
      <PasswordField
        label={labels.passwordConfirm}
        name="passwordConfirm"
        autoComplete="new-password"
        required
        error={state.fieldErrors?.passwordConfirm}
        showLabel={labels.showPassword}
        hideLabel={labels.hidePassword}
      />
      <SubmitButton pendingLabel={labels.pending}>{labels.submitRegister}</SubmitButton>
      <p className="text-center text-[12.5px] leading-relaxed text-muted">
        {labels.termsNote}{" "}
        <Link href={routes.page("terms")} className="font-semibold text-ink-soft underline-offset-2 hover:underline">
          {labels.termsLink}
        </Link>
      </p>
    </form>
  );
}

export function ForgotPasswordForm({ labels }: { labels: Labels }) {
  const [state, action] = useActionState(requestPasswordReset, initial);
  if (state.status === "success") {
    return <FormMessage tone="success">{state.message}</FormMessage>;
  }
  return (
    <form action={action} noValidate className="space-y-4">
      {state.message && <FormMessage tone="error">{state.message}</FormMessage>}
      <Field
        label={labels.email}
        name="email"
        type="email"
        autoComplete="email"
        inputMode="email"
        required
        defaultValue={state.values?.email}
        error={state.fieldErrors?.email}
      />
      <SubmitButton pendingLabel={labels.pending}>{labels.submitForgot}</SubmitButton>
    </form>
  );
}

export function UpdatePasswordForm({ labels }: { labels: Labels }) {
  const [state, action] = useActionState(updatePassword, initial);
  return (
    <form action={action} noValidate className="space-y-4">
      {state.message && <FormMessage tone="error">{state.message}</FormMessage>}
      <PasswordField
        label={labels.newPassword}
        name="password"
        autoComplete="new-password"
        required
        minLength={8}
        hint={labels.passwordHint}
        error={state.fieldErrors?.password}
        showLabel={labels.showPassword}
        hideLabel={labels.hidePassword}
      />
      <PasswordField
        label={labels.passwordConfirm}
        name="passwordConfirm"
        autoComplete="new-password"
        required
        error={state.fieldErrors?.passwordConfirm}
        showLabel={labels.showPassword}
        hideLabel={labels.hidePassword}
      />
      <SubmitButton pendingLabel={labels.pending}>{labels.submitUpdate}</SubmitButton>
    </form>
  );
}
