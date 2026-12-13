import "server-only";
import { addDays, type ISODay } from "./dates";
import { currentStreak, doneThisWeek, longestStreak } from "./streak";
import type { getSession } from "./session";

type Supabase = Awaited<ReturnType<typeof getSession>>["supabase"];

/** Active habits with their check-ins and streak stats. */
export async function getHabitsWithStats(supabase: Supabase, today: ISODay, historyDays = 120) {
  const since = addDays(today, -historyDays);
  const [{ data: habits }, { data: logs }] = await Promise.all([
    supabase.from("habits").select("*").eq("archived", false).order("created_at"),
    supabase.from("habit_logs").select("habit_id, day").gte("day", since),
  ]);

  const byHabit = new Map<string, Set<string>>();
  for (const log of logs ?? []) {
    if (!byHabit.has(log.habit_id)) byHabit.set(log.habit_id, new Set());
    byHabit.get(log.habit_id)!.add(log.day);
  }

  return (habits ?? []).map((habit) => {
    const logged = byHabit.get(habit.id) ?? new Set<string>();
    return {
      ...habit,
      logged,
      streak: currentStreak(logged, today),
      best: longestStreak(logged),
      thisWeek: doneThisWeek(logged, today),
      // Daily habits are measured by streak; "3 times a week" habits by weekly progress
      daily: habit.weekly_target === 7,
    };
  });
}
