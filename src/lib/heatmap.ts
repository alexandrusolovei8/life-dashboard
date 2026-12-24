import { addDays, startOfWeek, type ISODay } from "./dates";

/**
 * A year of days laid out like a calendar heatmap: one column per week,
 * Monday first, ending with the week that contains `today`. Days after
 * today are null.
 */
export function heatmapWeeks(today: ISODay, weeks = 53): (ISODay | null)[][] {
  const first = addDays(startOfWeek(today), -7 * (weeks - 1));
  return Array.from({ length: weeks }, (_, w) =>
    Array.from({ length: 7 }, (_, d) => {
      const day = addDays(first, w * 7 + d);
      return day <= today ? day : null;
    }),
  );
}
