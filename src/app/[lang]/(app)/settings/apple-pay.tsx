"use client";

import { useActionState, useState } from "react";
import { Check, Copy, KeyRound } from "lucide-react";
import { fill, type Dictionary } from "@/i18n/dictionaries";
import { createApiKey, type NewKey } from "./api-actions";

function CopyButton({ value, t }: { value: string; t: Dictionary["applePay"] }) {
  const [copied, setCopied] = useState(false);
  return (
    <button
      type="button"
      className="btn-quiet shrink-0 border border-rule"
      onClick={async () => {
        await navigator.clipboard.writeText(value);
        setCopied(true);
        setTimeout(() => setCopied(false), 2000);
      }}
    >
      {copied ? <Check aria-hidden size={14} /> : <Copy aria-hidden size={14} />}
      {copied ? t.copied : t.copy}
    </button>
  );
}

function Copyable({ value, t }: { value: string; t: Dictionary["applePay"] }) {
  return (
    <span className="mt-1.5 flex items-center gap-2">
      <code className="min-w-0 flex-1 overflow-x-auto rounded-md bg-paper px-2 py-1.5 text-xs whitespace-nowrap">{value}</code>
      <CopyButton value={value} t={t} />
    </span>
  );
}

export function ApplePaySetup({ endpoint, t }: { endpoint: string; t: Dictionary["applePay"] }) {
  const [state, action, pending] = useActionState<NewKey, FormData>(createApiKey, null);

  return (
    <div className="flex flex-col gap-6">
      <form action={action} className="flex flex-wrap items-end gap-3">
        <label className="flex min-w-48 flex-1 flex-col gap-1.5">
          <span className="text-sm font-medium">{t.keyName}</span>
          <input name="name" className="field" placeholder={t.keyNamePlaceholder} maxLength={60} />
        </label>
        <button type="submit" className="btn" disabled={pending} aria-busy={pending}>
          <KeyRound aria-hidden size={16} />
          {t.create}
        </button>
      </form>

      <div aria-live="polite">
        {state?.ok && (
          <div className="rounded-xl border border-jade bg-jade-soft p-4">
            <p className="text-sm font-medium">{t.created}</p>
            <Copyable value={state.token} t={t} />
          </div>
        )}
        {state && !state.ok && (
          <p className="rounded-lg bg-cinnabar-soft px-3 py-2 text-sm">{state.demo ? t.demoUnavailable : t.createFailed}</p>
        )}
      </div>

      <section>
        <h3 className="mb-3 font-semibold">{t.stepsTitle}</h3>
        <ol className="flex list-decimal flex-col gap-3 pl-5 text-sm">
          {t.steps.map((step, i) =>
            step.includes("{url}") ? (
              <li key={i}>
                {fill(step, { url: "" }).trim()}
                <Copyable value={endpoint} t={t} />
              </li>
            ) : (
              <li key={i}>{step}</li>
            ),
          )}
        </ol>
        <p className="mt-4 text-sm font-medium">{t.tapOnly}</p>
        <p className="mt-2 text-sm text-ink-soft">{t.note}</p>
      </section>

      <section className="border-t border-hairline pt-6">
        <h3 className="mb-1 font-semibold">{t.manualTitle}</h3>
        <p className="mb-3 text-sm text-ink-soft">{t.manualLead}</p>
        <ol className="flex list-decimal flex-col gap-3 pl-5 text-sm">
          {t.manualSteps.map((step, i) => (
            <li key={i}>{step}</li>
          ))}
        </ol>
      </section>
    </div>
  );
}
