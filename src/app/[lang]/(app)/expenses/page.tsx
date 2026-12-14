import type { Metadata } from "next";
import { Suspense } from "react";
import Link from "next/link";
import { FileUp, Plus, Trash2 } from "lucide-react";
import { CategoryBars } from "@/components/category-bars";
import { SubmitButton } from "@/components/submit-button";
import { Empty, PageHeader, Panel, Skeleton } from "@/components/ui";
import { fill } from "@/i18n/dictionaries";
import { getDictionary, getLocale, intlLocale } from "@/i18n/server";
import { CURRENCIES, formatMoney } from "@/lib/currency";
import { formatDay } from "@/lib/dates";
import { CATEGORIES, monthWindows, summarize } from "@/lib/expenses";
import { getRates } from "@/lib/rates";
import { getSession } from "@/lib/session";
import { createExpense, deleteExpense } from "./actions";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getDictionary()).expenses.title };
}

export default async function ExpensesPage() {
  const dict = await getDictionary();
  const locale = await getLocale();
  return (
    <>
      <PageHeader title={dict.expenses.title}>
        <Link href={`/${locale}/expenses/import`} className="btn-quiet border border-rule">
          <FileUp aria-hidden size={16} />
          {dict.importer.link}
        </Link>
      </PageHeader>
      <Suspense
        fallback={
          <div className="grid gap-6 lg:grid-cols-[2fr_3fr]">
            <Skeleton rows={5} />
            <Skeleton rows={6} />
          </div>
        }
      >
        <Expenses />
      </Suspense>
    </>
  );
}

async function Expenses() {
  const [dict, locale, { supabase, today, baseCurrency }] = await Promise.all([getDictionary(), getLocale(), getSession()]);
  const t = dict.expenses;
  const intl = intlLocale(locale);
  const { lastMonth } = monthWindows(today);

  const [{ data: monthRows }, { data: recent }, { rates, live }] = await Promise.all([
    supabase.from("expenses").select("*").gte("spent_on", lastMonth).lte("spent_on", today),
    supabase.from("expenses").select("*").order("spent_on", { ascending: false }).order("created_at", { ascending: false }).limit(30),
    getRates(baseCurrency),
  ]);

  const summary = summarize(monthRows ?? [], today, baseCurrency, rates);
  const lastCurrency = recent?.[0]?.currency ?? baseCurrency;
  const pct = new Intl.NumberFormat(intl, { style: "percent", maximumFractionDigits: 0 });

  return (
    <div className="grid items-start gap-6 lg:grid-cols-[2fr_3fr]">
      <div className="flex flex-col gap-6">
        <Panel title={t.thisMonth}>
          <p className="text-3xl font-bold tracking-tight">{formatMoney(summary.total, baseCurrency, intl)}</p>
          <p className="mt-1 text-sm text-ink-soft">
            {fill(dict.overview.expensesCount, { n: summary.count })}
            {summary.change !== null &&
              ` · ${fill(t.vsLastMonth, { sign: summary.change > 0 ? "+" : "", pct: pct.format(summary.change) })}`}
          </p>
        </Panel>

        <Panel title={t.newExpense}>
          <form action={createExpense} className="flex flex-col gap-3">
            <label className="flex flex-col gap-1.5">
              <span className="text-sm font-medium">{t.description}</span>
              <input name="description" className="field" placeholder={t.descriptionPlaceholder} maxLength={200} required />
            </label>
            <div className="grid grid-cols-[1fr_auto] gap-3">
              <label className="flex flex-col gap-1.5">
                <span className="text-sm font-medium">{t.amount}</span>
                <input name="amount" className="field num" inputMode="decimal" pattern="[0-9]+([.,][0-9]{1,2})?" required />
              </label>
              <label className="flex flex-col gap-1.5">
                <span className="text-sm font-medium">{t.currency}</span>
                <select name="currency" defaultValue={lastCurrency} className="field">
                  {CURRENCIES.map((c) => (
                    <option key={c}>{c}</option>
                  ))}
                </select>
              </label>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <label className="flex flex-col gap-1.5">
                <span className="text-sm font-medium">{t.category}</span>
                <select name="category" defaultValue="food" className="field">
                  {CATEGORIES.map((c) => (
                    <option key={c} value={c}>
                      {t.categories[c]}
                    </option>
                  ))}
                </select>
              </label>
              <label className="flex flex-col gap-1.5">
                <span className="text-sm font-medium">{t.date}</span>
                <input type="date" name="spent_on" defaultValue={today} max={today} className="field" />
              </label>
            </div>
            <SubmitButton>
              <Plus aria-hidden size={18} />
              {dict.common.add}
            </SubmitButton>
            <p className="text-xs text-ink-soft">{live ? fill(t.rateNote, { base: baseCurrency }) : t.ratesOffline}</p>
          </form>
        </Panel>
      </div>

      <div className="flex flex-col gap-6">
        <Panel title={t.byCategory}>
          {summary.categories.length ? (
            <CategoryBars data={summary.categories} labels={t.categories} columns={t.columns} currency={baseCurrency} intl={intl} />
          ) : (
            <Empty>{t.byCategoryEmpty}</Empty>
          )}
        </Panel>

        <Panel title={t.recent}>
          {recent?.length ? (
            <ul>
              {recent.map((e) => {
                const converted = e.currency !== e.base_currency;
                return (
                  <li key={e.id} className="group flex items-center gap-3 border-b border-rule py-2.5 last:border-b-0">
                    <div className="min-w-0 flex-1">
                      <p className="truncate">{e.description}</p>
                      <p className="text-xs text-ink-soft">
                        {t.categories[e.category] ?? e.category} · {formatDay(e.spent_on, intl, { day: "numeric", month: "short" })}
                        {e.source && ` · ${e.source === "alipay" ? "Alipay" : "WeChat Pay"}`}
                      </p>
                    </div>
                    <div className="num text-right">
                      <p className="font-semibold">{formatMoney(Number(e.amount), e.currency, intl)}</p>
                      {converted && (
                        <p className="text-xs text-ink-soft" title={fill(t.rate, { from: e.currency, rate: Number(e.rate_to_base).toPrecision(4), base: e.base_currency })}>
                          ≈ {formatMoney(Number(e.amount_base), e.base_currency, intl)}
                        </p>
                      )}
                    </div>
                    <form action={deleteExpense.bind(null, e.id)}>
                      <button
                        type="submit"
                        aria-label={`${dict.common.delete}: ${e.description}`}
                        className="btn-quiet opacity-60 group-hover:opacity-100 focus-visible:opacity-100"
                      >
                        <Trash2 aria-hidden size={16} />
                      </button>
                    </form>
                  </li>
                );
              })}
            </ul>
          ) : (
            <Empty>{t.empty}</Empty>
          )}
        </Panel>
      </div>
    </div>
  );
}
