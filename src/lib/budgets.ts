import { isCurrency, rateToBase, roundMoney, type Rates } from "./currency";
import { CATEGORIES, parseAmountInput } from "./expenses";

/**
 * Monthly spending targets per category. Stored in the account's metadata
 * (Supabase Auth), so they sync across devices without a schema migration.
 */
export type Budgets = { currency: string; limits: Partial<Record<string, number>> };

/** Reads stored budgets defensively: metadata can be edited by its owner. */
export function readBudgets(value: unknown): Budgets | null {
  if (!value || typeof value !== "object") return null;
  const { currency, limits } = value as { currency?: unknown; limits?: unknown };
  if (typeof currency !== "string" || !isCurrency(currency) || !limits || typeof limits !== "object") return null;

  const clean: Budgets["limits"] = {};
  for (const category of CATEGORIES) {
    const amount = (limits as Record<string, unknown>)[category];
    if (typeof amount === "number" && Number.isFinite(amount) && amount > 0) clean[category] = amount;
  }
  return { currency, limits: clean };
}

/** Builds budgets from form fields named after each category; blank means no budget. */
export function budgetsFromForm(formData: FormData, currency: string): Budgets | null {
  const limits: Budgets["limits"] = {};
  for (const category of CATEGORIES) {
    const raw = String(formData.get(category) ?? "").trim();
    if (!raw || /^0+([.,]0+)?$/.test(raw)) continue;
    const amount = parseAmountInput(raw);
    if (amount === null) return null;
    limits[category] = amount;
  }
  return { currency, limits };
}

/** This month's spending against each budget, in the current main currency. */
export function budgetProgress(
  budgets: Budgets | null,
  spent: { category: string; amount: number }[],
  base: string,
  rates: Rates,
) {
  if (!budgets) return [];
  const convert = budgets.currency === base ? 1 : rateToBase(rates, budgets.currency);
  return CATEGORIES.flatMap((category) => {
    const limit = budgets.limits[category];
    if (!limit) return [];
    const target = roundMoney(limit * convert);
    const used = roundMoney(spent.find((s) => s.category === category)?.amount ?? 0);
    return [{ category, limit: target, spent: used, ratio: target ? used / target : 0 }];
  }).sort((a, b) => b.ratio - a.ratio);
}
