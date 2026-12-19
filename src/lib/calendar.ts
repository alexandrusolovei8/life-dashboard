import { addDays, startOfWeek, type ISODay } from "./dates";

export const EVENT_KINDS = ["exam", "event", "other"] as const;
export type EventKind = (typeof EVENT_KINDS)[number];

export function isEventKind(value: unknown): value is EventKind {
  return typeof value === "string" && (EVENT_KINDS as readonly string[]).includes(value);
}

/** "2026-12" */
export type Month = string;

export function isMonth(value: unknown): value is Month {
  return typeof value === "string" && /^\d{4}-(0[1-9]|1[0-2])$/.test(value);
}

export function shiftMonth(month: Month, by: number): Month {
  const [y, m] = month.split("-").map(Number);
  const index = y * 12 + (m - 1) + by;
  return `${Math.floor(index / 12)}-${String((index % 12) + 1).padStart(2, "0")}`;
}

function lastDayOfMonth(month: Month): ISODay {
  return addDays(`${shiftMonth(month, 1)}-01`, -1);
}

/**
 * The weeks shown for a month: Monday to Sunday, from the week holding
 * the 1st to the week holding the last day (4–6 rows).
 */
export function monthGrid(month: Month): ISODay[][] {
  const first = startOfWeek(`${month}-01`);
  const last = addDays(startOfWeek(lastDayOfMonth(month)), 6);
  const weeks: ISODay[][] = [];
  for (let day = first; day <= last; day = addDays(day, 7)) {
    weeks.push(Array.from({ length: 7 }, (_, i) => addDays(day, i)));
  }
  return weeks;
}

/** Normalise "9:30", "09:30:00" → "09:30"; anything else → null. */
export function parseTime(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const match = value.trim().match(/^(\d{1,2}):(\d{2})(?::\d{2})?$/);
  if (!match) return null;
  const [h, m] = [Number(match[1]), Number(match[2])];
  return h < 24 && m < 60 ? `${String(h).padStart(2, "0")}:${match[2]}` : null;
}
