"use client";

import { useMemo, useOptimistic, type ReactNode } from "react";
import { unstable_rethrow } from "next/navigation";
import { toggleHabitDay } from "@/app/[lang]/(app)/habits/actions";
import { fill, type Dictionary } from "@/i18n/dictionaries";
import type { StripDay } from "@/lib/day-labels";
import { habitStats } from "@/lib/habit-stats";
import { HabitHeatmap } from "./habit-heatmap";
import { useToast } from "./toast";

/**
 * One habit: its streak, a row of day "seals" (each a button that stamps or
 * clears it) and, on the Habits page, the year's heatmap. A tap stamps at
 * once and the numbers follow; if saving fails it flips back.
 */
export function HabitTracker({
  habit,
  logged,
  today,
  days,
  months,
  t,
  variant,
  actions,
}: {
  habit: { id: string; name: string; weekly_target: number };
  logged: string[];
  today: string;
  /** The strip's days and their names, formatted on the server */
  days: StripDay[];
  /** Short month names for the heatmap */
  months?: string[];
  t: Dictionary["habits"];
  variant: "compact" | "card";
  actions?: ReactNode;
}) {
  const saved = useMemo(() => new Set(logged), [logged]);
  const [stamped, stamp] = useOptimistic(saved, (current, change: { day: string; on: boolean }) => {
    const next = new Set(current);
    if (change.on) next.add(change.day);
    else next.delete(change.day);
    return next;
  });
  const toast = useToast();
  const stats = habitStats(stamped, today, habit.weekly_target);

  async function toggle(day: string, on: boolean) {
    stamp({ day, on });
    try {
      const result = await toggleHabitDay(habit.id, day, on);
      if (result.error) toast.error(result.error);
    } catch (thrown) {
      unstable_rethrow(thrown);
      toast.error("save_failed");
    }
  }

  const weekly = fill(t.thisWeek, { done: stats.thisWeek, target: habit.weekly_target });
  const streak = fill(t.streak, { n: stats.streak });
  const met = stats.daily ? stats.streak > 0 : stats.thisWeek >= habit.weekly_target;
  const headline = <span className={`num font-bold whitespace-nowrap ${met ? "text-cinnabar" : "text-ink-soft"}`}>{stats.daily ? streak : weekly}</span>;

  const strip = (
    <ol className="grid grid-cols-7 gap-x-1 gap-y-2 sm:flex sm:flex-wrap sm:gap-1.5">
      {days.map(({ day, full, narrow }) => {
        const on = stamped.has(day);
        const isToday = day === today;
        return (
          <li key={day} className="flex flex-col items-center gap-1">
            <form action={() => toggle(day, !on)} className="flex w-full justify-center">
              <button
                type="submit"
                className="seal text-sm font-bold"
                data-on={on}
                data-today={isToday}
                aria-pressed={on}
                aria-label={`${habit.name}: ${fill(t.toggle, { day: full })}`}
                title={full}
              >
                ✓
              </button>
            </form>
            <span className={`text-[0.6875rem] leading-none ${isToday ? "font-bold text-cinnabar" : "text-ink-soft"}`} aria-hidden>
              {narrow}
            </span>
          </li>
        );
      })}
    </ol>
  );

  if (variant === "compact") {
    return (
      <div className="flex flex-col gap-2">
        <div className="flex items-baseline justify-between gap-3">
          <p className="font-medium">{habit.name}</p>
          <p className="text-sm">{headline}</p>
        </div>
        {strip}
      </div>
    );
  }

  return (
    <>
      <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold tracking-tight">{habit.name}</h2>
          <p className="num text-sm text-ink-soft">
            {stats.daily ? weekly : streak} · {fill(t.best, { n: stats.best })}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <p className="text-xl">{headline}</p>
          {actions}
        </div>
      </div>
      <p className="mb-2 text-xs text-ink-soft">{t.last14}</p>
      {strip}
      <HabitHeatmap name={habit.name} logged={stamped} today={today} months={months ?? []} t={t} />
    </>
  );
}
