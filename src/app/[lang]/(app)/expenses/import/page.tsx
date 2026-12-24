import type { Metadata } from "next";
import { PageHeader } from "@/components/ui";
import { getDictionary, getLocale, intlLocale } from "@/i18n/server";
import { Importer } from "./importer";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getDictionary()).importer.title };
}

export default async function ImportPage() {
  const dict = await getDictionary();
  const locale = await getLocale();
  const t = dict.importer;

  return (
    <>
      <PageHeader title={t.title} />
      <div className="grid items-start gap-8 lg:grid-cols-[3fr_2fr]">
        <div className="flex flex-col gap-6">
          <p className="max-w-prose text-ink-soft">{t.lead}</p>
          <Importer locale={locale} intl={intlLocale(locale)} t={t} categories={dict.expenses.categories} />
        </div>

        <aside className="flex flex-col gap-3 rounded-2xl border border-hairline p-5 text-sm">
          <h2 className="text-lg font-semibold tracking-tight">{t.howTo}</h2>
          <p>{t.alipaySteps}</p>
          <p>{t.wechatSteps}</p>
          <p className="text-ink-soft">{t.zipNote}</p>
          <p className="text-ink-soft">{t.refundsNote}</p>
        </aside>
      </div>
    </>
  );
}
