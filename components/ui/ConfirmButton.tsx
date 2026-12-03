"use client";

import type { ButtonHTMLAttributes } from "react";

/** A submit button that asks for confirmation first (when `confirmMessage` is set). */
export function ConfirmButton({ confirmMessage, onClick, ...props }: ButtonHTMLAttributes<HTMLButtonElement> & { confirmMessage?: string }) {
  return (
    <button
      type="submit"
      {...props}
      onClick={(event) => {
        if (confirmMessage && !window.confirm(confirmMessage)) {
          event.preventDefault();
          return;
        }
        onClick?.(event);
      }}
    />
  );
}
