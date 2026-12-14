import type { Metadata } from "next";
import { Suspense } from "react";
import Link from "next/link";
import { FileUp, Plus, Trash2, X } from "lucide-react";
import { CategoryBreakdown } from "@/components/category-breakdown";
import { CategoryIcon } from "@/components/category-icon";
import { MonthlyColumns } from "@/components/monthly-columns";
import { SubmitButton } from "@/components/submit-button";
import { Empty, PageHeader, Panel, Skeleton } from "@/components/ui";
import { fill } from "@/i18n/dictionaries";
import { getDictionary, getLocale, intlLocale } from "@/i18n/server";
import { CURRENCIES, formatMoney } from "@/lib/currency";
import { formatDay } from "@/lib/dates";
import { CATEGORIES, PERIODS, analysisStart, analyze, isCategory, isPeriod, monthlyTotals, type Period } from "@/lib/expenses";
import { getRates } from "@/lib/rates";
import { getSession } from "@/lib/session";
import { createExpense, deleteExpense } from "./actions";
import { CategorySelect } from "./category-select";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getDictionary()).expenses.title };
}

const SOURCE_LABELS: Record<string, string> = { alipay: "Alipay", wechat: "WeChat Pay", applepay: "Apple Pay", shortcut: "iPhone" };

export default async function ExpensesPage({ searchParams }: PageProps<"/[lang]/expenses">) {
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
          <div className="grid gap-6 lg:grid-cols-[3fr_2fr]">
            <Skeleton rows={6} />
            <Skeleton rows={4} />
          </div>
        }
      >
        <Expenses searchParams={searchParams} />
      </Suspense>
    </>
  );
}

async function Expenses({ searchParams }: { searchParams: PageProps<"/[lang]/expenses">["searchParams"] }) {
  const [params, dict, locale, { supabase, today, baseCurrency }] = await Promise.all([
    searchParams,
    getDictionary(),
    getLocale(),
    getSession(),
  ]);
  const t = dict.expenses;
  const intl = intlLocale(locale);

  const period: Period = isPeriod(params.period) ? params.period : "month";
  const category = typeof params.category === "string" && isCategory(params.category) ? params.category : undefined;

  const hrefFor = (next: { period?: Period; category?: string | null }) => {
    const q = new URLSearchParams();
    const p = next.period ?? period;
    const c = next.category === undefined ? category : next.category;
    if (p !== "month") q.set("period", p);
    if (c) q.set("category", c);
    const qs = q.toString();
    return `/${locale}/expenses${qs ? `?${qs}` : ""}`;
  };

  const [{ data: rows }, { data: lastOne }, { rates, live }] = await Promise.all([
    supabase.from("expenses").select("*").gte("spent_on", analysisStart(period, today)).lte("spent_on", today).limit(10000),
    supabase.from("expenses").select("currency").order("created_at", { ascending: false }).limit(1),
    getRates(baseCurrency),
  ]);

  const expenses = rows ?? [];
  const result = analyze(expenses, period, today, baseCurrency, rates, category);
  const trend = monthlyTotals(expenses, today, baseCurrency, rates, 6, category);
  const lastCurrency = lastOne?.[0]?.currency ?? baseCurrency;
  const pct = new Intl.NumberFormat(intl, { style: "percent", maximumFractionDigits: 0 });
  const categoryName = category ? t.categories[category] : "";

  return (
    <div className="flex flex-col gap-6">
      {/* Period picker */}
      <nav aria-label={t.periodLabel} className="-mx-1 flex gap-1 overflow-x-auto px-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        {PERIODS.map((p) => (
          <Link
            key={p}
            href={hrefFor({ period: p })}
            scroll={false}
            aria-current={p === period ? "page" : undefined}
            className={`shrink-0 rounded-full border px-4 py-1.5 text-sm font-medium transition-colors ${
              p === period ? "border-ink bg-ink text-paper" : "border-rule text-ink-soft hover:border-ink hover:text-ink"
            }`}
          >
            {t.periods[p]}
          </Link>
        ))}
      </nav>

      <div className="grid items-start gap-6 lg:grid-cols-[3fr_2fr]">
        <div className="flex flex-col gap-6">
          {/* Total for the period */}
          <section className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <p className="flex items-center gap-2 text-ink-soft">
                {category && <CategoryIcon category={category} />}
                {category ? `${categoryName} · ${t.periods[period]}` : t.periods[period]}
              </p>
              <p className="text-3xl font-bold tracking-tight md:text-[2.75rem] md:leading-tight">
                {formatMoney(result.total, baseCurrency, intl)}
              </p>
              <p className="text-sm text-ink-soft">
                {fill(dict.overview.expensesCount, { n: result.count })}
                {result.change !== null &&
                  ` · ${fill(t.vsPrevious, { sign: result.change > 0 ? "+" : "", pct: pct.format(result.change) })}`}
              </p>
            </div>
            {category && (
              <Link href={hrefFor({ category: null })} scroll={false} className="btn-quiet border border-rule">
                <X aria-hidden size={14} />
                {t.clearFilter}
              </Link>
            )}
          </section>

          {/* Where the money goes */}
          <Panel title={t.whereMoneyWent}>
            {result.categories.length ? (
              <>
                <p className="-mt-2 mb-3 text-sm text-ink-soft">{t.whereMoneyWentHint}</p>
                <CategoryBreakdown
                  data={result.categories}
                  labels={t.categories}
                  currency={baseCurrency}
                  intl={intl}
                  active={category}
                  paymentsLabel={t.payments}
                  hrefFor={(c) => hrefFor({ category: c })}
                />
              </>
            ) : (
              <Empty>{t.periodEmpty}</Empty>
            )}
          </Panel>

          {/* The expenses themselves */}
          <Panel title={category ? fill(t.listOf, { category: categoryName }) : t.list}>
            {result.expenses.length ? (
              <ul>
                {result.expenses.slice(0, 100).map((e) => {
                  const converted = e.currency !== e.base_currency;
                  return (
                    <li key={e.id} className="group flex items-center gap-3 border-b border-rule py-2.5 last:border-b-0">
                      <span className="grid size-8 shrink-0 place-items-center rounded-lg bg-paper text-ink-soft">
                        <CategoryIcon category={e.category} />
                      </span>
                      <div className="min-w-0 flex-1">
                        <p className="truncate">{e.description}</p>
                        <p className="flex flex-wrap items-center gap-x-1 text-xs text-ink-soft">
                          <CategorySelect
                            id={e.id}
                            category={e.category}
                            labels={t.categories}
                            label={fill(t.changeCategory, { item: e.description })}
                          />
                          <span>· {formatDay(e.spent_on, intl, { day: "numeric", month: "short" })}</span>
                          {e.source && <span>· {SOURCE_LABELS[e.source] ?? e.source}</span>}
                        </p>
                      </div>
                      <div className="num text-right">
                        <p className="font-semibold">{formatMoney(Number(e.amount), e.currency, intl)}</p>
                        {converted && (
                          <p
                            className="text-xs text-ink-soft"
                            title={fill(t.rate, { from: e.currency, rate: Number(e.rate_to_base).toPrecision(4), base: e.base_currency })}
                          >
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
              <Empty>{t.periodEmpty}</Empty>
            )}
          </Panel>
        </div>

        <div className="flex flex-col gap-6">
          <Panel title={category ? fill(t.trendOf, { category: categoryName }) : t.trend}>
            <MonthlyColumns data={trend} currency={baseCurrency} intl={intl} caption={t.trend} />
          </Panel>

          {result.largest.length > 0 && (
            <Panel title={t.largest}>
              <ol className="flex flex-col gap-2">
                {result.largest.map((e) => (
                  <li key={e.id} className="flex items-center gap-3">
                    <span className="text-ink-soft">
                      <CategoryIcon category={e.category} />
                    </span>
                    <span className="min-w-0 flex-1 truncate">{e.description}</span>
                    <span className="num font-semibold whitespace-nowrap">{formatMoney(e.value, baseCurrency, intl)}</span>
                  </li>
                ))}
              </ol>
            </Panel>
          )}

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
                  <select name="category" defaultValue={category ?? "food"} className="field">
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
      </div>
    </div>
  );
}
