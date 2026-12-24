"use client";

import { createContext, useState, useTransition, type FormEvent, type ReactNode } from "react";
import { unstable_rethrow } from "next/navigation";
import type { ActionResult, ErrorCode } from "@/lib/action";
import { useToast } from "./toast";

/** Lets buttons inside an ActionForm know it's saving. */
export const FormPending = createContext(false);

/**
 * A form that saves with a Server Action. If saving fails, the error is shown
 * inside the form and everything typed stays put; on success the form resets.
 * (Without JavaScript it still posts straight to the action.)
 */
export function ActionForm({
  action,
  children,
  className,
  reset = true,
  onSuccess,
  prepare,
}: {
  action: (formData: FormData) => Promise<ActionResult>;
  children: ReactNode;
  className?: string;
  reset?: boolean;
  onSuccess?: () => void;
  /** Last touches to the values before they're sent */
  prepare?: (formData: FormData) => void;
}) {
  const [error, setError] = useState<ErrorCode | null>(null);
  const [pending, startTransition] = useTransition();
  const toast = useToast();

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);
    prepare?.(data);
    setError(null);
    startTransition(async () => {
      let result: ActionResult;
      try {
        result = await action(data);
      } catch (thrown) {
        unstable_rethrow(thrown);
        result = { error: "save_failed" }; // Offline, or the server couldn't be reached
      }
      if (result.error) return setError(result.error);
      if (result.warning === "approx_rate") toast.approximateRate();
      if (reset) form.reset();
      onSuccess?.();
    });
  }

  return (
    <form action={action as unknown as (formData: FormData) => void} onSubmit={submit} className={className}>
      <FormPending.Provider value={pending}>{children}</FormPending.Provider>
      {error && (
        <p role="alert" className="col-span-full w-full basis-full rounded-lg bg-cinnabar-soft px-3 py-2 text-sm text-ink">
          {toast.errorText(error)}
        </p>
      )}
    </form>
  );
}
