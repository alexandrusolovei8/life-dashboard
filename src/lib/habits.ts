import "server-only";
import type { ISODay } from "./dates";
import { habitStats } from "./habit-stats";
import { fetchAll, must } from "./paginate";
import type { getSession } from "./session";

type Supabase = Awaited<ReturnType<typeof getSession>>["supabase"];

/**
 * Habits with their whole check-in history and streak stats. The history is
 * read in full: a window would cap streaks at its length.
 */
export async function getHabitsWithStats(supabase: Supabase, today: ISODay) {
  const [habits, logs] = await Promise.all([
    supabase.from("habits").select("*").order("created_at").then(must),
    fetchAll((from, to) =>
      supabase.from("habit_logs").select("habit_id, day").order("day").order("habit_id").range(from, to),
    ),
  ]);

  const byHabit = new Map<string, Set<string>>();
  for (const log of logs) {
    if (!byHabit.has(log.habit_id)) byHabit.set(log.habit_id, new Set());
    byHabit.get(log.habit_id)!.add(log.day);
  }

  return (habits ?? []).map((habit) => {
    const logged = byHabit.get(habit.id) ?? new Set<string>();
    return { ...habit, logged, ...habitStats(logged, today, habit.weekly_target) };
  });
}
