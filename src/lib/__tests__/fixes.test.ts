import { describe, expect, it } from "vitest";
import { budgetProgress, budgetsFromForm, readBudgets } from "../budgets";
import { expensesCsv } from "../csv";
import { CURRENCIES, FALLBACK_EUR_RATES } from "../currency";
import { addDays, isValidDay, shiftMonthsSameDay } from "../dates";
import { monthWindows, parseAmountInput, periodRange, searchExpenses } from "../expenses";
import { habitStats } from "../habit-stats";
import { heatmapWeeks } from "../heatmap";
import { parseDay } from "../import/parse";
import { fetchAll, must, PAGE_SIZE } from "../paginate";
import { detectCurrency, parseWalletAmount } from "../payments";
import type { Expense } from "../supabase/database.types";

describe("prefixed dollar signs", () => {
  it.each([
    ["A$12.50", "AUD"],
    ["AU$12.50", "AUD"],
    ["C$8", "CAD"],
    ["CA$8", "CAD"],
    ["NT$150", "TWD"],
    ["R$ 25,90", "BRL"],
    ["BR$25", "BRL"],
    ["S$6", "SGD"],
    ["SG$6", "SGD"],
    ["US$4", "USD"],
    ["HK$80", "HKD"],
    ["MX$90", "MXN"],
    ["$5", "USD"],
  ])("%s → %s", (input, expected) => {
    expect(detectCurrency(input)).toBe(expected);
  });

  it("recognises only currencies the app can convert", () => {
    for (const code of ["AUD", "CAD", "TWD", "BRL"] as const) {
      expect(CURRENCIES).toContain(code);
      expect(FALLBACK_EUR_RATES[code]).toBeGreaterThan(0);
    }
    expect(parseWalletAmount("R$ 1.234,50", "EUR")).toEqual({ amount: 1234.5, currency: "BRL" });
  });
});

describe("calendar date validation", () => {
  it.each(["2026-01-01", "2026-12-31", "2028-02-29"])("accepts %s", (day) => {
    expect(isValidDay(day)).toBe(true);
  });

  it.each(["2026-13-99", "2026-02-29", "2026-04-31", "2026-00-10", "2026-1-5", "0000-01-01", "", "tomorrow", null, 20260101])(
    "rejects %s",
    (day) => {
      expect(isValidDay(day)).toBe(false);
    },
  );

  it("also rejects impossible dates in imported bills", () => {
    expect(parseDay("2026-02-30 10:00:00")).toBeNull();
    expect(parseDay("2026-2-28 10:00:00")).toBe("2026-02-28");
  });
});

describe("comparison windows", () => {
  it("moves a day by months, clamping and keeping month ends", () => {
    expect(shiftMonthsSameDay("2026-12-14", -3)).toBe("2026-09-14");
    expect(shiftMonthsSameDay("2026-05-30", -3)).toBe("2026-02-28");
    expect(shiftMonthsSameDay("2026-11-30", -1)).toBe("2026-10-31");
    expect(shiftMonthsSameDay("2028-02-29", -12)).toBe("2027-02-28");
  });

  it("compares three months with the same elapsed days, three months earlier", () => {
    expect(periodRange("3m", "2027-02-10")).toEqual({ from: "2026-12-01", to: "2027-02-10", prevFrom: "2026-09-01", prevTo: "2026-11-10" });
  });

  it("compares complete months at month end", () => {
    expect(monthWindows("2026-11-30").lastMonthSameDay).toBe("2026-10-31");
    expect(periodRange("3m", "2026-12-31").prevTo).toBe("2026-09-30");
  });

  it("never builds an impossible date on a leap day", () => {
    expect(periodRange("year", "2028-02-29").prevTo).toBe("2027-02-28");
  });
});

describe("streaks over the full history", () => {
  it("counts runs longer than 120 days", () => {
    const today = "2026-12-24";
    const logged = new Set(Array.from({ length: 400 }, (_, i) => addDays(today, -i)));
    expect(habitStats(logged, today, 7)).toMatchObject({ streak: 400, best: 400, daily: true });
  });

  it("lays a year out in Monday-first weeks ending this week", () => {
    const weeks = heatmapWeeks("2026-12-24"); // a Thursday
    expect(weeks).toHaveLength(53);
    expect(weeks[0][0]).toBe("2025-12-22");
    expect(weeks.at(-1)).toEqual(["2026-12-21", "2026-12-22", "2026-12-23", "2026-12-24", null, null, null]);
  });
});

describe("fetchAll", () => {
  const source = (total: number) => {
    const calls: [number, number][] = [];
    const page = async (from: number, to: number) => {
      calls.push([from, to]);
      return { data: Array.from({ length: total }, (_, i) => i).slice(from, to + 1), error: null };
    };
    return { calls, page };
  };

  it.each([0, 999, 1000, 1001, 3500])("returns all %i rows", async (total) => {
    const rows = await fetchAll(source(total).page);
    expect(rows).toHaveLength(total);
    expect(new Set(rows).size).toBe(total);
  });

  it("asks for 1,000-row ranges until a short page", async () => {
    const { calls, page } = source(2500);
    await fetchAll(page);
    expect(PAGE_SIZE).toBe(1000);
    expect(calls).toEqual([
      [0, 999],
      [1000, 1999],
      [2000, 2999],
    ]);
  });

  it("throws instead of returning a partial list", async () => {
    await expect(fetchAll(async () => ({ data: null, error: { message: "boom" } }))).rejects.toThrow("boom");
    expect(() => must({ data: null, error: { message: "nope" } })).toThrow("nope");
  });
});

const expense = (over: Partial<Expense>): Expense => ({
  id: "1",
  user_id: "u",
  description: "Café",
  category: "food",
  amount: 3,
  currency: "EUR",
  base_currency: "EUR",
  rate_to_base: 1,
  amount_base: 3,
  spent_on: "2026-12-01",
  source: null,
  external_id: null,
  created_at: "2026-12-01T00:00:00Z",
  ...over,
});

describe("expense tools", () => {
  it("searches descriptions and category names, ignoring case and accents", () => {
    const rows = [expense({}), expense({ id: "2", description: "Metro", category: "transport" })];
    const labels = { food: "Comida", transport: "Transporte" };
    expect(searchExpenses(rows, "CAFE", labels).map((e) => e.id)).toEqual(["1"]);
    expect(searchExpenses(rows, "transpor", labels).map((e) => e.id)).toEqual(["2"]);
    expect(searchExpenses(rows, "  ", labels)).toHaveLength(2);
  });

  it("reads typed amounts strictly", () => {
    expect(parseAmountInput("12,50")).toBe(12.5);
    expect(parseAmountInput("12.5")).toBe(12.5);
    for (const bad of ["", "0", "-1", "1e5", "1,234.5", "12.345", "abc"]) expect(parseAmountInput(bad)).toBeNull();
  });

  it("exports CSV that quotes safely and never runs formulas", () => {
    const csv = expensesCsv([expense({ description: '=HYPERLINK("x")' }), expense({ description: "火锅, 朋友" })], { food: "Food" });
    expect(csv.startsWith("\uFEFFdate,description,category")).toBe(true);
    expect(csv).toContain(`2026-12-01,"'=HYPERLINK(""x"")",Food,3,EUR,3,EUR,1,`);
    expect(csv).toContain('"火锅, 朋友"');
  });
});

describe("budgets", () => {
  it("reads a form, leaving blanks and zeros without a budget", () => {
    const form = new FormData();
    form.set("food", "250");
    form.set("transport", "0");
    form.set("leisure", "");
    expect(budgetsFromForm(form, "EUR")).toEqual({ currency: "EUR", limits: { food: 250 } });
    form.set("shopping", "lots");
    expect(budgetsFromForm(form, "EUR")).toBeNull();
  });

  it("ignores stored values it can't trust", () => {
    expect(readBudgets({ currency: "XXX", limits: {} })).toBeNull();
    expect(readBudgets("nope")).toBeNull();
    expect(readBudgets({ currency: "EUR", limits: { food: "1", travel: 5, hack: 2 } })).toEqual({ currency: "EUR", limits: { travel: 5 } });
  });

  it("converts limits set in another currency", () => {
    const progress = budgetProgress({ currency: "CNY", limits: { food: 800 } }, [{ category: "food", amount: 120 }], "EUR", { EUR: 1, CNY: 8 });
    expect(progress).toEqual([{ category: "food", limit: 100, spent: 120, ratio: 1.2 }]);
  });
});
