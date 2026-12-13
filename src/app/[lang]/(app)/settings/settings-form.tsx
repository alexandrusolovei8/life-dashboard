"use client";

import { useActionState } from "react";
import type { Dictionary } from "@/i18n/dictionaries";
import { CURRENCIES } from "@/lib/currency";
import { updateSettings } from "./actions";

export function SettingsForm({
  baseCurrency,
  timezone,
  timezones,
  t,
  saveLabel,
}: {
  baseCurrency: string;
  timezone: string;
  timezones: string[];
  t: Dictionary["settings"];
  saveLabel: string;
}) {
  const [state, action, pending] = useActionState(updateSettings, { saved: false });

  return (
    <form action={action} className="flex max-w-lg flex-col gap-6">
      <label className="flex flex-col gap-1.5">
        <span className="font-medium">{t.baseCurrency}</span>
        <select name="base_currency" defaultValue={baseCurrency} className="field" aria-describedby="currency-help">
          {CURRENCIES.map((c) => (
            <option key={c}>{c}</option>
          ))}
        </select>
        <span id="currency-help" className="text-sm text-ink-soft">
          {t.baseCurrencyHelp}
        </span>
      </label>

      <label className="flex flex-col gap-1.5">
        <span className="font-medium">{t.timezone}</span>
        <select name="timezone" defaultValue={timezone} className="field" aria-describedby="tz-help">
          {timezones.map((tz) => (
            <option key={tz}>{tz}</option>
          ))}
        </select>
        <span id="tz-help" className="text-sm text-ink-soft">
          {t.timezoneHelp}
        </span>
      </label>

      <div className="flex items-center gap-4">
        <button type="submit" className="btn" disabled={pending} aria-busy={pending}>
          {saveLabel}
        </button>
        <p aria-live="polite" className="text-sm font-medium text-jade">
          {state.saved && !pending ? t.saved : ""}
        </p>
      </div>
    </form>
  );
}
