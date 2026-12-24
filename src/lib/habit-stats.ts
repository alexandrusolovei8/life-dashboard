import type { ISODay } from "./dates";
import { currentStreak, doneThisWeek, longestStreak } from "./streak";

/** Streaks and weekly progress from a habit's complete check-in history. */
export function habitStats(logged: ReadonlySet<ISODay>, today: ISODay, weeklyTarget: number) {
  return {
    streak: currentStreak(logged, today),
    best: longestStreak(logged),
    thisWeek: doneThisWeek(logged, today),
    // Daily habits are measured by streak; "3 times a week" habits by weekly progress
    daily: weeklyTarget === 7,
  };
}
