import { ActionForm } from "@/components/action-form";
import { CategoryIcon } from "@/components/category-icon";
import { SubmitButton } from "@/components/submit-button";
import { Panel } from "@/components/ui";
import { fill, type Dictionary } from "@/i18n/dictionaries";
import type { budgetProgress, Budgets } from "@/lib/budgets";
import { formatMoney, rateToBase, roundMoney, type Rates } from "@/lib/currency";
import { CATEGORIES } from "@/lib/expenses";
import { saveBudgets } from "./actions";

/** This month's spending against each category's budget, and the form to set them. */
export function BudgetsPanel({
  budgets,
  progress,
  baseCurrency,
  rates,
  intl,
  t,
}: {
  budgets: Budgets | null;
  progress: ReturnType<typeof budgetProgress>;
  baseCurrency: string;
  rates: Rates;
  intl: string;
  t: Dictionary["expenses"];
}) {
  // Budgets set in another main currency are shown converted
  const current = (category: string) => {
    const limit = budgets?.limits[category];
    if (!budgets || !limit) return "";
    return String(budgets.currency === baseCurrency ? limit : roundMoney(limit * rateToBase(rates, budgets.currency)));
  };

  return (
    <Panel title={t.budgets}>
      {progress.length > 0 ? (
        <ul className="flex flex-col gap-3">
          {progress.map((b) => {
            const over = b.spent > b.limit;
            const text = fill(t.budgetOf, {
              spent: formatMoney(b.spent, baseCurrency, intl),
              limit: formatMoney(b.limit, baseCurrency, intl),
            });
            return (
              <li key={b.category} className="flex flex-col gap-1">
                <div className="flex flex-wrap items-baseline justify-between gap-x-3 text-sm">
                  <span className="flex items-center gap-2 font-medium">
                    <CategoryIcon category={b.category} />
                    {t.categories[b.category]}
                  </span>
                  <span className="num text-ink-soft">{text}</span>
                </div>
                <div
                  role="progressbar"
                  aria-label={`${t.categories[b.category]}: ${text}`}
                  aria-valuemin={0}
                  aria-valuemax={100}
                  aria-valuenow={Math.min(100, Math.round(b.ratio * 100))}
                  className="h-2 w-full rounded-full bg-jade-soft"
                >
                  <div className={`h-full rounded-full ${over ? "bg-cinnabar" : "bg-jade"}`} style={{ width: `${Math.min(100, b.ratio * 100)}%` }} />
                </div>
                {over && (
                  <p className="text-xs font-semibold text-cinnabar">
                    {fill(t.overBudget, { amount: formatMoney(b.spent - b.limit, baseCurrency, intl) })}
                  </p>
                )}
              </li>
            );
          })}
        </ul>
      ) : (
        <p className="text-sm text-ink-soft">{t.budgetsHint}</p>
      )}

      <details className="mt-4 rounded-xl border border-hairline">
        <summary className="flex min-h-11 cursor-pointer items-center px-3 text-sm font-medium">{t.setBudgets}</summary>
        {/* Remounts after saving, so the fields show the stored values */}
        <ActionForm key={JSON.stringify(budgets)} action={saveBudgets} reset={false} className="flex flex-col gap-2 border-t border-hairline p-3">
          <p className="text-xs text-ink-soft">{fill(t.budgetsIn, { currency: baseCurrency })}</p>
          {CATEGORIES.map((c) => (
            <label key={c} className="flex items-center justify-between gap-3 text-sm">
              <span className="flex items-center gap-2">
                <CategoryIcon category={c} />
                {t.categories[c]}
              </span>
              <input
                name={c}
                defaultValue={current(c)}
                inputMode="decimal"
                pattern="[0-9]+([.,][0-9]{1,2})?"
                placeholder="—"
                className="field num w-28 text-right"
              />
            </label>
          ))}
          <SubmitButton>{t.saveBudgets}</SubmitButton>
        </ActionForm>
      </details>
    </Panel>
  );
}
