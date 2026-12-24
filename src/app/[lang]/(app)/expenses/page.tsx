import type { Metadata } from "next";
import { Suspense } from "react";
import Form from "next/form";
import Link from "next/link";
import { Download, FileUp, Plus, Search, Trash2, X } from "lucide-react";
import { ActionButton } from "@/components/action-button";
import { ActionForm } from "@/components/action-form";
import { CategoryBreakdown } from "@/components/category-breakdown";
import { CategoryIcon } from "@/components/category-icon";
import { ExpenseEditor } from "@/components/expense-editor";
import { MonthlyColumns } from "@/components/monthly-columns";
import { SubmitButton } from "@/components/submit-button";
import { Empty, PageHeader, Panel, Skeleton } from "@/components/ui";
import { fill } from "@/i18n/dictionaries";
import { getDictionary, getLocale, intlLocale } from "@/i18n/server";
import { CURRENCIES, formatMoney } from "@/lib/currency";
import { budgetProgress } from "@/lib/budgets";
import { formatDay } from "@/lib/dates";
import {
  CATEGORIES,
  PERIODS,
  analysisStart,
  analyze,
  isCategory,
  isPeriod,
  monthlyTotals,
  searchExpenses,
  type Period,
} from "@/lib/expenses";
import { getExpenses, getLastCurrency } from "@/lib/queries";
import { getRates } from "@/lib/rates";
import { getSession } from "@/lib/session";
import { createExpense, deleteExpense } from "./actions";
import { BudgetsPanel } from "./budgets-panel";
import { CategorySelect } from "./category-select";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getDictionary()).expenses.title };
}

/** Expenses listed before "Load more" */
const PAGE = 50;

const SOURCE_LABELS: Record<string, string> = { alipay: "Alipay", wechat: "WeChat Pay", applepay: "Apple Pay", shortcut: "iPhone" };

export default async function ExpensesPage({ searchParams }: PageProps<"/[lang]/expenses">) {
  const dict = await getDictionary();
  const locale = await getLocale();
  return (
    <>
      <PageHeader title={dict.expenses.title}>
        <div className="flex flex-wrap gap-2">
          <Link href={`/${locale}/expenses/import`} className="btn-quiet min-h-11 border border-rule">
            <FileUp aria-hidden size={16} />
            {dict.importer.link}
          </Link>
          {/* A download, not a page: a plain link so it's never prefetched */}
          <a href={`/api/expenses/export?lang=${locale}`} download className="btn-quiet min-h-11 border border-rule">
            <Download aria-hidden size={16} />
            {dict.expenses.exportAll}
          </a>
        </div>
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
  const [params, dict, locale, { supabase, today, baseCurrency, budgets }] = await Promise.all([
    searchParams,
    getDictionary(),
    getLocale(),
    getSession(),
  ]);
  const t = dict.expenses;
  const intl = intlLocale(locale);

  const period: Period = isPeriod(params.period) ? params.period : "month";
  const category = typeof params.category === "string" && isCategory(params.category) ? params.category : undefined;

  const query = typeof params.q === "string" ? params.q.slice(0, 100) : "";
  const shown = Math.max(PAGE, Math.min(100_000, Number(params.show) || PAGE));

  const hrefFor = (next: { period?: Period; category?: string | null; show?: number }) => {
    const q = new URLSearchParams();
    const p = next.period ?? period;
    const c = next.category === undefined ? category : next.category;
    if (p !== "month") q.set("period", p);
    if (c) q.set("category", c);
    if (query) q.set("q", query);
    if (next.show) q.set("show", String(next.show));
    const qs = q.toString();
    return `/${locale}/expenses${qs ? `?${qs}` : ""}`;
  };

  const [expenses, lastCurrency, { rates, live }] = await Promise.all([
    getExpenses(supabase, analysisStart(period, today), today),
    getLastCurrency(supabase, baseCurrency),
    getRates(baseCurrency),
  ]);

  const result = analyze(expenses, period, today, baseCurrency, rates, category);
  const trend = monthlyTotals(expenses, today, baseCurrency, rates, 6, category);
  const matches = searchExpenses(result.expenses, query, t.categories);
  // Budgets are monthly, whichever period is on screen
  const thisMonth = analyze(expenses, "month", today, baseCurrency, rates).categories;
  const progress = budgetProgress(budgets, thisMonth, baseCurrency, rates);
  const exportQuery = new URLSearchParams({ lang: locale, period, ...(category && { category }), ...(query && { q: query }) });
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
            className={`flex min-h-11 shrink-0 items-center rounded-full border px-4 text-sm font-medium transition-colors md:min-h-9 ${
              p === period ? "border-ink bg-ink text-paper" : "border-rule text-ink-soft hover:border-ink hover:text-ink"
            }`}
          >
            {t.periods[p]}
          </Link>
        ))}
      </nav>

      <div className="grid items-start gap-6 lg:grid-cols-[3fr_2fr]">
        <div className="flex min-w-0 flex-col gap-6">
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
              {!live && <p className="text-xs text-ink-soft">{t.ratesOffline}</p>}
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
          <Panel
            title={category ? fill(t.listOf, { category: categoryName }) : t.list}
            action={
              <a href={`/api/expenses/export?${exportQuery}`} download className="btn-quiet text-sm">
                <Download aria-hidden size={14} />
                {t.exportCsv}
              </a>
            }
          >
            <Form action={`/${locale}/expenses`} scroll={false} className="mb-2 flex gap-2">
              {period !== "month" && <input type="hidden" name="period" value={period} />}
              {category && <input type="hidden" name="category" value={category} />}
              <input type="search" name="q" key={query} defaultValue={query} placeholder={t.searchPlaceholder} aria-label={t.search} maxLength={100} className="field" />
              <button type="submit" aria-label={t.search} className="btn shrink-0">
                <Search aria-hidden size={18} />
              </button>
            </Form>
            {matches.length ? (
              <>
                <ul>
                  {matches.slice(0, shown).map((e) => {
                    const converted = e.currency !== e.base_currency;
                    return (
                      <li key={e.id} className="group flex items-center gap-2 border-b border-hairline py-2 last:border-b-0 sm:gap-3">
                        <span className="hidden size-8 shrink-0 place-items-center rounded-lg bg-paper text-ink-soft sm:grid">
                          <CategoryIcon category={e.category} />
                        </span>
                        <div className="min-w-0 flex-1">
                          <p className="truncate">{e.description}</p>
                          <p className="flex flex-wrap items-center gap-x-1 text-xs text-ink-soft">
                            <CategorySelect id={e.id} category={e.category} labels={t.categories} label={fill(t.changeCategory, { item: e.description })} />
                            <span>· {formatDay(e.spent_on, intl, { day: "numeric", month: "short" })}</span>
                            {e.source && <span>· {SOURCE_LABELS[e.source] ?? e.source}</span>}
                          </p>
                        </div>
                        <div className="num text-right">
                          <p className="font-semibold whitespace-nowrap">{formatMoney(Number(e.amount), e.currency, intl)}</p>
                          {converted && (
                            <p
                              className="text-xs whitespace-nowrap text-ink-soft"
                              title={fill(t.rate, { from: e.currency, rate: Number(e.rate_to_base).toPrecision(4), base: e.base_currency })}
                            >
                              ≈ {formatMoney(Number(e.amount_base), e.base_currency, intl)}
                            </p>
                          )}
                        </div>
                        <div className="flex shrink-0 flex-col sm:flex-row">
                          <ExpenseEditor expense={e} today={today} t={t} saveLabel={dict.common.save} />
                          <ActionButton
                            action={deleteExpense.bind(null, e.id)}
                            done={dict.common.deleted}
                            label={`${dict.common.delete}: ${e.description}`}
                            className="btn-quiet opacity-70 group-hover:opacity-100 focus-visible:opacity-100"
                          >
                            <Trash2 aria-hidden size={16} />
                          </ActionButton>
                        </div>
                      </li>
                    );
                  })}
                </ul>
                {matches.length > shown && (
                  <div className="mt-3 flex flex-col items-center gap-1">
                    <Link href={hrefFor({ show: shown + PAGE })} scroll={false} className="btn-quiet min-h-11 border border-rule">
                      {t.loadMore}
                    </Link>
                    <p className="num text-xs text-ink-soft">{fill(t.showing, { shown, total: matches.length })}</p>
                  </div>
                )}
              </>
            ) : (
              <Empty>{query ? t.noMatches : t.periodEmpty}</Empty>
            )}
          </Panel>
        </div>

        <div className="flex min-w-0 flex-col gap-6">
          <BudgetsPanel budgets={budgets} progress={progress} baseCurrency={baseCurrency} rates={rates} intl={intl} t={t} />

          <Panel title={category ? fill(t.trendOf, { category: categoryName }) : t.trend}>
            <MonthlyColumns data={trend} currency={baseCurrency} intl={intl} caption={t.trend} hint={t.chartHint} />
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
            <ActionForm action={createExpense} className="flex flex-col gap-3">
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
            </ActionForm>
          </Panel>
        </div>
      </div>
    </div>
  );
}
