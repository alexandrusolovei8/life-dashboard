import type { Expense } from "./supabase/database.types";
import { rateToBase, type Rates } from "./currency";
import { addDays, shiftMonthsSameDay, startOfMonth, type ISODay } from "./dates";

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
  return { thisMonth, lastMonth, lastMonthSameDay: shiftMonthsSameDay(today, -1) };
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

// ---------------------------------------------------------------------------
// Analysis by period and category
// ---------------------------------------------------------------------------

export const PERIODS = ["month", "last-month", "3m", "year"] as const;
export type Period = (typeof PERIODS)[number];

export function isPeriod(value: unknown): value is Period {
  return typeof value === "string" && (PERIODS as readonly string[]).includes(value);
}

function shiftMonths(day: ISODay, months: number): ISODay {
  const [y, m] = day.split("-").map(Number);
  const index = y * 12 + (m - 1) + months;
  const year = Math.floor(index / 12);
  const month = (index % 12) + 1;
  return `${year}-${String(month).padStart(2, "0")}-01`;
}

/**
 * The days a period covers, plus the comparable stretch before it. The
 * previous stretch always ends at the same point as the current one
 * ("this month" on the 14th is compared with the 1st–14th of last month),
 * so a half-finished period isn't measured against a whole one.
 */
export function periodRange(period: Period, today: ISODay) {
  const thisMonth = startOfMonth(today);
  switch (period) {
    case "month": {
      const { lastMonth, lastMonthSameDay } = monthWindows(today);
      return { from: thisMonth, to: today, prevFrom: lastMonth, prevTo: lastMonthSameDay };
    }
    case "last-month": {
      const from = shiftMonths(thisMonth, -1);
      return { from, to: addDays(thisMonth, -1), prevFrom: shiftMonths(thisMonth, -2), prevTo: addDays(from, -1) };
    }
    case "3m": {
      const from = shiftMonths(thisMonth, -2);
      return { from, to: today, prevFrom: shiftMonths(thisMonth, -5), prevTo: shiftMonthsSameDay(today, -3) };
    }
    case "year": {
      const from = `${today.slice(0, 4)}-01-01`;
      const prevFrom = `${Number(today.slice(0, 4)) - 1}-01-01`;
      const prevTo = shiftMonthsSameDay(today, -12);
      return { from, to: today, prevFrom, prevTo };
    }
  }
}

/** Earliest day the analysis needs: the previous stretch, or six months of trend. */
export function analysisStart(period: Period, today: ISODay): ISODay {
  const { prevFrom } = periodRange(period, today);
  const trendStart = shiftMonths(startOfMonth(today), -5);
  return prevFrom < trendStart ? prevFrom : trendStart;
}

export type CategoryTotal = { category: string; amount: number; count: number };

export function analyze(
  expenses: Expense[],
  period: Period,
  today: ISODay,
  base: string,
  rates: Rates,
  category?: string,
) {
  const { from, to, prevFrom, prevTo } = periodRange(period, today);
  const inCategory = (e: Expense) => !category || e.category === category;

  let total = 0;
  let previous = 0;
  const byCategory = new Map<string, CategoryTotal>();
  const inPeriod: (Expense & { value: number })[] = [];

  for (const e of expenses) {
    const value = valueInBase(e, base, rates);
    if (e.spent_on >= from && e.spent_on <= to) {
      // Category totals always show every category, so the filter can be switched
      const entry = byCategory.get(e.category) ?? { category: e.category, amount: 0, count: 0 };
      entry.amount += value;
      entry.count++;
      byCategory.set(e.category, entry);
      if (inCategory(e)) {
        total += value;
        inPeriod.push({ ...e, value });
      }
    } else if (e.spent_on >= prevFrom && e.spent_on <= prevTo && inCategory(e)) {
      previous += value;
    }
  }

  inPeriod.sort((a, b) => b.spent_on.localeCompare(a.spent_on) || b.created_at.localeCompare(a.created_at));

  return {
    total,
    count: inPeriod.length,
    change: previous > 0 ? (total - previous) / previous : null,
    categories: [...byCategory.values()].sort((a, b) => b.amount - a.amount),
    expenses: inPeriod,
    largest: [...inPeriod].sort((a, b) => b.value - a.value).slice(0, 5),
  };
}

/** Spending per calendar month for the last `months` months, oldest first. */
export function monthlyTotals(
  expenses: Expense[],
  today: ISODay,
  base: string,
  rates: Rates,
  months = 6,
  category?: string,
): { month: string; amount: number }[] {
  const thisMonth = startOfMonth(today);
  const keys = Array.from({ length: months }, (_, i) => shiftMonths(thisMonth, i - (months - 1)).slice(0, 7));
  const totals = new Map(keys.map((k) => [k, 0]));
  for (const e of expenses) {
    if (category && e.category !== category) continue;
    const key = e.spent_on.slice(0, 7);
    if (totals.has(key)) totals.set(key, totals.get(key)! + valueInBase(e, base, rates));
  }
  return keys.map((month) => ({ month, amount: totals.get(month)! }));
}

/** Case- and accent-insensitive match on the description or the category's name. */
export function searchExpenses<T extends Pick<Expense, "description" | "category">>(
  expenses: T[],
  query: string,
  labels: Record<string, string>,
): T[] {
  const fold = (s: string) => s.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase();
  const wanted = fold(query.trim());
  if (!wanted) return expenses;
  return expenses.filter((e) => fold(`${e.description} ${labels[e.category] ?? e.category}`).includes(wanted));
}

/** "12,50" or "12.50" → 12.5; anything else (including zero) → null. */
export function parseAmountInput(value: unknown): number | null {
  const text = String(value ?? "").trim();
  if (!/^\d{1,9}([.,]\d{1,2})?$/.test(text)) return null;
  const amount = Number(text.replace(",", "."));
  return amount > 0 ? amount : null;
}
