import "server-only";
import type { Dictionary } from "@/i18n/dictionaries";
import { fill } from "@/i18n/dictionaries";
import { diffDays, type ISODay } from "./dates";
import { must } from "./paginate";
import type { getSession } from "./session";

type Supabase = Awaited<ReturnType<typeof getSession>>["supabase"];

export async function getGoalsWithMilestones(supabase: Supabase) {
  const [goals, milestones] = await Promise.all([
    supabase.from("goals").select("*").order("target_date", { ascending: true, nullsFirst: false }).order("created_at").then(must),
    supabase.from("milestones").select("*").order("created_at").then(must),
  ]);

  return (goals ?? []).map((goal) => {
    const own = (milestones ?? []).filter((m) => m.goal_id === goal.id);
    const done = own.filter((m) => m.done).length;
    return { ...goal, milestones: own, done, total: own.length, progress: own.length ? done / own.length : 0 };
  });
}

export function countdown(target: ISODay | null, today: ISODay, t: Dictionary["goals"]) {
  if (!target) return null;
  const days = diffDays(today, target);
  if (days > 0) return { text: fill(t.daysLeft, { n: days }), overdue: false };
  if (days === 0) return { text: t.dueToday, overdue: false };
  return { text: fill(t.overdueBy, { n: -days }), overdue: true };
}
