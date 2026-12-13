import type { Expense } from "./supabase/database.types";
import { rateToBase, type Rates } from "./currency";
import { addDays, startOfMonth, type ISODay } from "./dates";

export const CATEGORIES = [
  "food",
  "transport",
  "housing",
  "leisure",
  "travel",
  "health",
  "education",
  "shopping",
  "other",
] as const;

export type Category = (typeof CATEGORIES)[number];

export function isCategory(value: string): value is Category {
  return (CATEGORIES as readonly string[]).includes(value);
}

/**
 * An expense's value in the current base currency. Normally that's the
 * frozen amount_base; if the person changed their main currency since,
 * re-express it with today's rates.
 */
export function valueInBase(expense: Pick<Expense, "amount_base" | "base_currency">, base: string, rates: Rates): number {
  const amount = Number(expense.amount_base);
  if (expense.base_currency === base) return amount;
  return amount * rateToBase(rates, expense.base_currency);
}

export function monthWindows(today: ISODay) {
  const thisMonth = startOfMonth(today);
  const lastMonth = startOfMonth(addDays(thisMonth, -1));
  // Same point in the previous month, for a fair month-to-date comparison
  const dayOfMonth = Number(today.slice(8, 10));
  const lastMonthSameDay = addDays(lastMonth, dayOfMonth - 1);
  return { thisMonth, lastMonth, lastMonthSameDay: lastMonthSameDay < thisMonth ? lastMonthSameDay : addDays(thisMonth, -1) };
}

export function summarize(expenses: Expense[], today: ISODay, base: string, rates: Rates) {
  const { thisMonth, lastMonth, lastMonthSameDay } = monthWindows(today);
  let total = 0;
  let previous = 0;
  let count = 0;
  const byCategory = new Map<string, number>();

  for (const e of expenses) {
    const value = valueInBase(e, base, rates);
    if (e.spent_on >= thisMonth && e.spent_on <= today) {
      total += value;
      count++;
      byCategory.set(e.category, (byCategory.get(e.category) ?? 0) + value);
    } else if (e.spent_on >= lastMonth && e.spent_on <= lastMonthSameDay) {
      previous += value;
    }
  }

  const categories = [...byCategory.entries()]
    .map(([category, amount]) => ({ category, amount }))
    .sort((a, b) => b.amount - a.amount);

  const change = previous > 0 ? (total - previous) / previous : null;
  return { total, count, categories, change };
}
