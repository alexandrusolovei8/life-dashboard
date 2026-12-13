import type { Dictionary } from "@/i18n/dictionaries";
import { diffDays, formatDay, type ISODay } from "./dates";

/** "Overdue", "Today", "Tomorrow" or a short date. */
export function dueLabel(
  due: ISODay | null,
  today: ISODay,
  t: Dictionary["tasks"],
  noDate: string,
  intl: string,
): { text: string; tone: "overdue" | "soon" | "normal" } {
  if (!due) return { text: noDate, tone: "normal" };
  const days = diffDays(today, due);
  if (days < 0) return { text: `${t.overdue} · ${formatDay(due, intl, { day: "numeric", month: "short" })}`, tone: "overdue" };
  if (days === 0) return { text: t.today, tone: "soon" };
  if (days === 1) return { text: t.tomorrow, tone: "soon" };
  return { text: formatDay(due, intl, { weekday: "short", day: "numeric", month: "short" }), tone: "normal" };
}
