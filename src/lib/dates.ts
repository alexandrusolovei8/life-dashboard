/**
 * Date helpers that work on plain ISO calendar days ("2026-12-13").
 * Using strings for days avoids timezone drift: a habit ticked on the
 * 13th in Shanghai stays on the 13th, whatever the server's timezone.
 */

export type ISODay = string;

/** Today's calendar day in a given IANA timezone. */
export function todayIn(timeZone: string, now: Date = new Date()): ISODay {
  try {
    // en-CA formats as YYYY-MM-DD
    return new Intl.DateTimeFormat("en-CA", {
      timeZone,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    }).format(now);
  } catch {
    return now.toISOString().slice(0, 10);
  }
}

function toUTC(day: ISODay): Date {
  const [y, m, d] = day.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d));
}

function fromUTC(date: Date): ISODay {
  return date.toISOString().slice(0, 10);
}

export function addDays(day: ISODay, amount: number): ISODay {
  const date = toUTC(day);
  date.setUTCDate(date.getUTCDate() + amount);
  return fromUTC(date);
}

/** Whole days from `a` to `b` (positive when b is later). */
export function diffDays(a: ISODay, b: ISODay): number {
  return Math.round((toUTC(b).getTime() - toUTC(a).getTime()) / 86_400_000);
}

/** The last `count` days ending on `end`, oldest first. */
export function lastDays(end: ISODay, count: number): ISODay[] {
  return Array.from({ length: count }, (_, i) => addDays(end, i - (count - 1)));
}

/** Monday of the week that contains `day`. */
export function startOfWeek(day: ISODay): ISODay {
  const weekday = (toUTC(day).getUTCDay() + 6) % 7; // 0 = Monday
  return addDays(day, -weekday);
}

export function startOfMonth(day: ISODay): ISODay {
  return `${day.slice(0, 7)}-01`;
}

export function formatDay(day: ISODay, locale: string, options: Intl.DateTimeFormatOptions): string {
  return new Intl.DateTimeFormat(locale, { ...options, timeZone: "UTC" }).format(toUTC(day));
}
