import { addDays, startOfWeek, type ISODay } from "./dates";

/**
 * Current streak: consecutive logged days ending today.
 * If today isn't logged yet, the streak still counts from yesterday,
 * so it doesn't "break" in the morning before you've had a chance.
 */
export function currentStreak(loggedDays: Iterable<ISODay>, today: ISODay): number {
  const days = new Set(loggedDays);
  let cursor = days.has(today) ? today : addDays(today, -1);
  let streak = 0;
  while (days.has(cursor)) {
    streak++;
    cursor = addDays(cursor, -1);
  }
  return streak;
}

/** Longest run of consecutive days ever logged. */
export function longestStreak(loggedDays: Iterable<ISODay>): number {
  const sorted = [...new Set(loggedDays)].sort();
  let best = 0;
  let run = 0;
  let previous: ISODay | null = null;
  for (const day of sorted) {
    run = previous !== null && addDays(previous, 1) === day ? run + 1 : 1;
    best = Math.max(best, run);
    previous = day;
  }
  return best;
}

/** How many days were logged in the Monday-to-Sunday week containing `today`. */
export function doneThisWeek(loggedDays: Iterable<ISODay>, today: ISODay): number {
  const monday = startOfWeek(today);
  let count = 0;
  for (const day of new Set(loggedDays)) {
    if (day >= monday && day <= today) count++;
  }
  return count;
}
