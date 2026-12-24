"use client";

import { useContext, type ReactNode } from "react";
import { useFormStatus } from "react-dom";
import { FormPending } from "./action-form";

/** A submit button that disables itself while its form's action runs. */
export function SubmitButton({
  children,
  className = "btn",
  ...rest
}: { children: ReactNode; className?: string } & React.ButtonHTMLAttributes<HTMLButtonElement>) {
  const status = useFormStatus();
  const saving = useContext(FormPending);
  const pending = status.pending || saving;
  return (
    <button type="submit" disabled={pending} aria-busy={pending} className={className} {...rest}>
      {children}
    </button>
  );
}
