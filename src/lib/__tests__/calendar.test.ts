import { describe, expect, it } from "vitest";
import { isMonth, monthGrid, parseTime, shiftMonth } from "../calendar";

describe("monthGrid", () => {
  it("starts on the Monday before the 1st and ends on the Sunday after the last day", () => {
    const weeks = monthGrid("2026-12"); // Dec 1 2026 is a Tuesday, Dec 31 a Thursday
    expect(weeks[0][0]).toBe("2026-11-30");
    expect(weeks.at(-1)!.at(-1)).toBe("2027-01-03");
    expect(weeks).toHaveLength(5);
    expect(weeks.every((w) => w.length === 7)).toBe(true);
  });

  it("handles a month that starts on Monday and February", () => {
    expect(monthGrid("2027-02")[0][0]).toBe("2027-02-01");
    expect(monthGrid("2027-02")).toHaveLength(4);
    expect(monthGrid("2026-08")).toHaveLength(6); // Aug 2026: Saturday 1st, Monday 31st
  });
});

describe("months and times", () => {
  it("moves between months across years", () => {
    expect(shiftMonth("2026-12", 1)).toBe("2027-01");
    expect(shiftMonth("2027-01", -1)).toBe("2026-12");
  });

  it("validates months", () => {
    expect(isMonth("2026-12")).toBe(true);
    expect(isMonth("2026-13")).toBe(false);
    expect(isMonth("x")).toBe(false);
  });

  it("normalises times", () => {
    expect(parseTime("9:30")).toBe("09:30");
    expect(parseTime("09:30:00")).toBe("09:30");
    expect(parseTime("25:00")).toBeNull();
    expect(parseTime("")).toBeNull();
  });
});
