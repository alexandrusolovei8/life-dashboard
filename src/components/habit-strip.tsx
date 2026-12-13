import { toggleHabitDay } from "@/app/[lang]/(app)/habits/actions";
import { fill, type Dictionary } from "@/i18n/dictionaries";
import { formatDay, lastDays } from "@/lib/dates";

/**
 * A row of day "seals" for one habit. Each day is a button that stamps
 * or clears it; stamped days carry a cinnabar seal.
 */
export function HabitStrip({
  habitId,
  habitName,
  logged,
  today,
  days,
  intl,
  t,
}: {
  habitId: string;
  habitName: string;
  logged: Set<string>;
  today: string;
  days: number;
  intl: string;
  t: Dictionary["habits"];
}) {
  return (
    <ol className="flex flex-wrap gap-1.5">
      {lastDays(today, days).map((day) => {
        const on = logged.has(day);
        const isToday = day === today;
        const full = formatDay(day, intl, { weekday: "long", day: "numeric", month: "long" });
        return (
          <li key={day} className="flex flex-col items-center gap-1">
            <form action={toggleHabitDay.bind(null, habitId, day, !on)}>
              <button
                type="submit"
                className="seal text-sm font-bold"
                data-on={on}
                data-today={isToday}
                aria-pressed={on}
                aria-label={`${habitName}: ${fill(t.toggle, { day: full })}`}
                title={full}
              >
                ✓
              </button>
            </form>
            <span className={`text-[0.6875rem] leading-none ${isToday ? "font-bold text-cinnabar" : "text-ink-soft"}`} aria-hidden>
              {formatDay(day, intl, { weekday: "narrow" })}
            </span>
          </li>
        );
      })}
    </ol>
  );
}
