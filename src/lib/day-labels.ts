import { formatDay, lastDays, type ISODay } from "./dates";

export type StripDay = { day: ISODay; full: string; narrow: string };

/**
 * The names a habit's row of days needs. Formatted on the server and passed to
 * the client, because Node's and the browser's locale data don't always agree
 * ("Sep" or "Sept"), which would break hydration.
 */
export function stripDays(today: ISODay, count: number, locale: string): StripDay[] {
  return lastDays(today, count).map((day) => ({
    day,
    full: formatDay(day, locale, { weekday: "long", day: "numeric", month: "long" }),
    narrow: formatDay(day, locale, { weekday: "narrow" }),
  }));
}

/** January to December, abbreviated. */
export function monthNames(locale: string): string[] {
  return Array.from({ length: 12 }, (_, i) => formatDay(`2026-${String(i + 1).padStart(2, "0")}-01`, locale, { month: "short" }));
}
