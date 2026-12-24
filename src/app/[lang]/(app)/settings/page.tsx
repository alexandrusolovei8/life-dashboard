import type { Metadata } from "next";
import { headers } from "next/headers";
import { Suspense } from "react";
import { Trash2 } from "lucide-react";
import { ConfirmButton } from "@/components/action-button";
import { ThemeToggle } from "@/components/theme";
import { PageHeader, Panel, Skeleton } from "@/components/ui";
import { fill } from "@/i18n/dictionaries";
import { getDictionary, getLocale, intlLocale } from "@/i18n/server";
import { getSession } from "@/lib/session";
import { revokeApiKey } from "./api-actions";
import { ApplePaySetup } from "./apple-pay";
import { SettingsForm } from "./settings-form";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getDictionary()).settings.title };
}

export default async function SettingsPage() {
  const dict = await getDictionary();
  return (
    <>
      <PageHeader title={dict.settings.title} />
      <div className="flex flex-col gap-6">
        <Panel>
          <Suspense fallback={<Skeleton rows={2} />}>
            <Settings />
          </Suspense>
        </Panel>
        <Panel title={dict.theme.label}>
          <div className="max-w-xs">
            <ThemeToggle t={dict.theme} />
          </div>
        </Panel>
        <Panel title={dict.applePay.title}>
          <p className="mb-6 max-w-prose text-ink-soft">{dict.applePay.lead}</p>
          <Suspense fallback={<Skeleton rows={3} />}>
            <ApplePay />
          </Suspense>
        </Panel>
      </div>
    </>
  );
}

async function Settings() {
  const [dict, { baseCurrency, timezone }] = await Promise.all([getDictionary(), getSession()]);
  const timezones = ["UTC", ...Intl.supportedValuesOf("timeZone")];

  return (
    <SettingsForm
      baseCurrency={baseCurrency}
      timezone={timezone}
      timezones={timezones}
      t={dict.settings}
      saveLabel={dict.common.save}
    />
  );
}

async function ApplePay() {
  const [dict, locale, { supabase, timezone }, requestHeaders] = await Promise.all([getDictionary(), getLocale(), getSession(), headers()]);
  const t = dict.applePay;
  const intl = intlLocale(locale);

  // The address the iPhone will call, based on the address this page was opened at
  const host = requestHeaders.get("x-forwarded-host") ?? requestHeaders.get("host") ?? "localhost:3000";
  const proto = requestHeaders.get("x-forwarded-proto") ?? (host.startsWith("localhost") ? "http" : "https");
  const endpoint = `${proto}://${host}/api/expenses`;

  const { data: keys } = await supabase
    .from("api_tokens")
    .select("id, name, created_at, last_used_at")
    .order("created_at", { ascending: false });
  const when = (iso: string) => new Intl.DateTimeFormat(intl, { dateStyle: "medium", timeStyle: "short", timeZone: timezone }).format(new Date(iso));

  return (
    <div className="grid gap-8 lg:grid-cols-[3fr_2fr]">
      <ApplePaySetup endpoint={endpoint} t={t} />
      <section>
        <h3 className="mb-3 font-semibold">{t.keys}</h3>
        {keys?.length ? (
          <ul>
            {keys.map((k) => (
              <li key={k.id} className="flex items-center gap-3 border-b border-hairline py-2.5 last:border-b-0">
                <div className="min-w-0 flex-1">
                  <p className="truncate font-medium">{k.name}</p>
                  <p className="text-xs text-ink-soft">
                    {fill(t.createdOn, { date: when(k.created_at) })} ·{" "}
                    {k.last_used_at ? fill(t.lastUsed, { date: when(k.last_used_at) }) : t.neverUsed}
                  </p>
                </div>
                <ConfirmButton
                  action={revokeApiKey.bind(null, k.id)}
                  label={`${t.revoke}: ${k.name}`}
                  title={fill(t.revokeTitle, { name: k.name })}
                  body={t.revokeBody}
                  confirm={t.revoke}
                  cancel={dict.feedback.cancel}
                >
                  <Trash2 aria-hidden size={16} />
                </ConfirmButton>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-sm text-ink-soft">{t.noKeys}</p>
        )}
      </section>
    </div>
  );
}
