import { describe, expect, it } from "vitest";
import { addDays, diffDays, lastDays, startOfWeek, todayIn } from "../dates";
import { currentStreak, doneThisWeek, longestStreak } from "../streak";
import { FALLBACK_EUR_RATES, rateToBase, rebase, roundMoney } from "../currency";

describe("dates", () => {
  it("adds days across month and year boundaries", () => {
    expect(addDays("2026-12-31", 1)).toBe("2027-01-01");
    expect(addDays("2027-03-01", -1)).toBe("2027-02-28");
  });

  it("counts days between two dates", () => {
    expect(diffDays("2026-12-13", "2027-01-20")).toBe(38);
  });

  it("lists the last N days oldest first", () => {
    expect(lastDays("2026-12-13", 3)).toEqual(["2026-12-11", "2026-12-12", "2026-12-13"]);
  });

  it("finds Monday of the week", () => {
    expect(startOfWeek("2026-12-13")).toBe("2026-12-07"); // Sunday -> previous Monday
    expect(startOfWeek("2026-12-07")).toBe("2026-12-07");
  });

  it("uses the person's timezone for today", () => {
    const lateEveningUTC = new Date("2026-12-13T20:00:00Z");
    expect(todayIn("Asia/Shanghai", lateEveningUTC)).toBe("2026-12-14");
    expect(todayIn("Europe/Madrid", lateEveningUTC)).toBe("2026-12-13");
  });
});

describe("streaks", () => {
  const today = "2026-12-13";

  it("counts consecutive days ending today", () => {
    expect(currentStreak(["2026-12-11", "2026-12-12", "2026-12-13"], today)).toBe(3);
  });

  it("keeps yesterday's streak alive until today is over", () => {
    expect(currentStreak(["2026-12-11", "2026-12-12"], today)).toBe(2);
  });

  it("resets after a missed day", () => {
    expect(currentStreak(["2026-12-10", "2026-12-11"], today)).toBe(0);
  });

  it("finds the longest run", () => {
    expect(longestStreak(["2026-12-01", "2026-12-02", "2026-12-03", "2026-12-07", "2026-12-08"])).toBe(3);
    expect(longestStreak([])).toBe(0);
  });

  it("counts check-ins this week", () => {
    expect(doneThisWeek(["2026-12-06", "2026-12-07", "2026-12-10"], today)).toBe(2);
  });
});

describe("currency", () => {
  it("converts to the base currency", () => {
    const rates = { EUR: 1, CNY: 8 };
    expect(roundMoney(100 * rateToBase(rates, "CNY"))).toBe(12.5);
  });

  it("re-bases EUR rates to another currency", () => {
    const usd = rebase(FALLBACK_EUR_RATES, "USD");
    expect(usd.USD).toBe(1);
    expect(roundMoney(usd.EUR)).toBe(roundMoney(1 / 1.08));
  });

  it("rejects unknown currencies", () => {
    expect(() => rateToBase({ EUR: 1 }, "XXX")).toThrow();
  });
});

import { fill } from "../../i18n/dictionaries";

describe("fill", () => {
  it("replaces placeholders", () => {
    expect(fill("{done} de {total}", { done: 1, total: 3 })).toBe("1 de 3");
  });

  it("picks singular or plural", () => {
    expect(fill("{n} gasto|{n} gastos", { n: 1 })).toBe("1 gasto");
    expect(fill("{n} gasto|{n} gastos", { n: 0 })).toBe("0 gastos");
    expect(fill("{n} gasto|{n} gastos", { n: 5 })).toBe("5 gastos");
  });
});
