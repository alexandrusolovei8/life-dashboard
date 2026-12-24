import { describe, expect, it } from "vitest";
import { analysisStart, analyze, monthlyTotals, periodRange } from "../expenses";
import type { Expense } from "../supabase/database.types";

const rates = { EUR: 1, CNY: 8 };
let n = 0;
const e = (spent_on: string, category: string, amount_base: number): Expense => ({
  id: `e${++n}`,
  user_id: "u",
  description: `${category} ${spent_on}`,
  category,
  amount: amount_base,
  currency: "EUR",
  base_currency: "EUR",
  rate_to_base: 1,
  amount_base,
  spent_on,
  source: null,
  external_id: null,
  created_at: `${spent_on}T10:00:00Z`,
});

const today = "2026-12-14";
const data = [
  e("2026-12-01", "housing", 450),
  e("2026-12-10", "food", 30),
  e("2026-12-12", "food", 20),
  e("2026-12-13", "transport", 10),
  e("2026-11-05", "food", 40),
  e("2026-11-20", "food", 100), // after Nov 14: outside the month-to-date comparison
  e("2026-10-02", "travel", 300),
  e("2026-01-15", "leisure", 60),
  e("2025-12-10", "leisure", 999), // last year, same period
];

describe("periodRange", () => {
  it("compares this month with the same days of last month", () => {
    expect(periodRange("month", today)).toEqual({ from: "2026-12-01", to: today, prevFrom: "2026-11-01", prevTo: "2026-11-14" });
  });

  it("covers whole months for last month, and equal stretches for three months", () => {
    expect(periodRange("last-month", today)).toMatchObject({ from: "2026-11-01", to: "2026-11-30", prevFrom: "2026-10-01", prevTo: "2026-10-31" });
    expect(periodRange("3m", today)).toMatchObject({ from: "2026-10-01", to: today, prevFrom: "2026-07-01", prevTo: "2026-09-14" });
  });

  it("handles January and year boundaries", () => {
    expect(periodRange("last-month", "2027-01-20")).toMatchObject({ from: "2026-12-01", to: "2026-12-31" });
    expect(periodRange("year", today)).toMatchObject({ from: "2026-01-01", prevFrom: "2025-01-01", prevTo: "2025-12-14" });
  });

  it("loads enough history for the comparison and the six-month trend", () => {
    expect(analysisStart("month", today)).toBe("2026-07-01");
    expect(analysisStart("year", today)).toBe("2025-01-01");
  });
});

describe("analyze", () => {
  it("ranks categories by spending in the period", () => {
    const result = analyze(data, "month", today, "EUR", rates);
    expect(result.total).toBe(510);
    expect(result.categories.map((c) => [c.category, c.amount, c.count])).toEqual([
      ["housing", 450, 1],
      ["food", 50, 2],
      ["transport", 10, 1],
    ]);
    // 510 vs 40 in Nov 1–14
    expect(result.change).toBeCloseTo(510 / 40 - 1);
  });

  it("filters the total and list by category but keeps every category in the ranking", () => {
    const result = analyze(data, "month", today, "EUR", rates, "food");
    expect(result.total).toBe(50);
    expect(result.expenses).toHaveLength(2);
    expect(result.categories).toHaveLength(3);
    expect(result.change).toBeCloseTo(50 / 40 - 1);
  });

  it("lists the largest expenses first", () => {
    expect(analyze(data, "3m", today, "EUR", rates).largest.map((x) => x.amount_base)).toEqual([450, 300, 100, 40, 30]);
  });
});

describe("monthlyTotals", () => {
  it("returns six months, oldest first, with empty months as zero", () => {
    expect(monthlyTotals(data, today, "EUR", rates)).toEqual([
      { month: "2026-07", amount: 0 },
      { month: "2026-08", amount: 0 },
      { month: "2026-09", amount: 0 },
      { month: "2026-10", amount: 300 },
      { month: "2026-11", amount: 140 },
      { month: "2026-12", amount: 510 },
    ]);
  });

  it("can follow one category", () => {
    expect(monthlyTotals(data, today, "EUR", rates, 2, "food")).toEqual([
      { month: "2026-11", amount: 140 },
      { month: "2026-12", amount: 50 },
    ]);
  });
});
