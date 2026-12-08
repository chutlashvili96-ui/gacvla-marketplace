"use client";

import clsx from "clsx";
import { AlertCircle, CheckCircle2, Eye, EyeOff } from "lucide-react";
import { useState, type InputHTMLAttributes, type ReactNode } from "react";
import { useFormStatus } from "react-dom";

const inputBase =
  "h-12 w-full rounded-[var(--radius-control)] bg-paper px-3.5 text-[15px] text-ink outline-none ring-1 ring-inset transition-shadow placeholder:text-muted focus:ring-2 focus:ring-saperavi";

interface FieldProps extends InputHTMLAttributes<HTMLInputElement> {
  label: string;
  name: string;
  error?: string;
  hint?: string;
  trailing?: ReactNode;
}

export function Field({ label, name, error, hint, trailing, className, ...input }: FieldProps) {
  const id = `f-${name}`;
  const describedBy = error ? `${id}-error` : hint ? `${id}-hint` : undefined;
  return (
    <div className={className}>
      <label htmlFor={id} className="mb-1.5 block text-[13.5px] font-semibold text-ink-soft">
        {label}
      </label>
      <div className="relative">
        <input
          id={id}
          name={name}
          aria-invalid={error ? true : undefined}
          aria-describedby={describedBy}
          className={clsx(inputBase, error ? "ring-sell" : "ring-line-strong", trailing && "pr-12")}
          {...input}
        />
        {trailing && <div className="absolute inset-y-0 right-1 flex items-center">{trailing}</div>}
      </div>
      {error ? (
        <p id={`${id}-error`} className="mt-1.5 text-[13px] text-sell">
          {error}
        </p>
      ) : hint ? (
        <p id={`${id}-hint`} className="mt-1.5 text-[12.5px] text-muted">
          {hint}
        </p>
      ) : null}
    </div>
  );
}

export function PasswordField({
  showLabel,
  hideLabel,
  ...props
}: Omit<FieldProps, "type" | "trailing"> & { showLabel: string; hideLabel: string }) {
  const [visible, setVisible] = useState(false);
  return (
    <Field
      {...props}
      type={visible ? "text" : "password"}
      trailing={
        <button
          type="button"
          onClick={() => setVisible((v) => !v)}
          aria-label={visible ? hideLabel : showLabel}
          aria-pressed={visible}
          className="grid size-10 place-items-center rounded-lg text-muted hover:text-ink"
        >
          {visible ? <EyeOff className="size-[18px]" /> : <Eye className="size-[18px]" />}
        </button>
      }
    />
  );
}

export function SubmitButton({ children, pendingLabel }: { children: ReactNode; pendingLabel: string }) {
  const { pending } = useFormStatus();
  return (
    <button
      type="submit"
      disabled={pending}
      aria-disabled={pending}
      className="inline-flex h-12 w-full items-center justify-center rounded-[var(--radius-control)] bg-saperavi text-[15px] font-semibold text-white transition-colors hover:bg-saperavi-deep disabled:cursor-wait disabled:opacity-70"
    >
      {pending ? pendingLabel : children}
    </button>
  );
}

export function FormMessage({ tone, children }: { tone: "error" | "success" | "info"; children: ReactNode }) {
  const Icon = tone === "success" ? CheckCircle2 : AlertCircle;
  return (
    <div
      role={tone === "error" ? "alert" : "status"}
      className={clsx(
        "flex gap-2.5 rounded-[var(--radius-control)] px-3.5 py-3 text-[14px] leading-snug",
        tone === "error" && "bg-sell-tint text-sell",
        tone === "success" && "bg-free-tint text-free",
        tone === "info" && "bg-exchange-tint text-exchange",
      )}
    >
      <Icon className="mt-0.5 size-[18px] shrink-0" aria-hidden="true" />
      <p>{children}</p>
    </div>
  );
}
