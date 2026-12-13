import type { Metadata } from "next";
import { Suspense } from "react";
import { PageHeader, Panel, Skeleton } from "@/components/ui";
import { getDictionary } from "@/i18n/server";
import { getSession } from "@/lib/session";
import { SettingsForm } from "./settings-form";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getDictionary()).settings.title };
}

export default async function SettingsPage() {
  const dict = await getDictionary();
  return (
    <>
      <PageHeader title={dict.settings.title} />
      <Panel>
        <Suspense fallback={<Skeleton rows={2} />}>
          <Settings />
        </Suspense>
      </Panel>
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
