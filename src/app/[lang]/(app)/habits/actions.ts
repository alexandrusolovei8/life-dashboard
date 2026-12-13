"use server";

import { refresh } from "next/cache";
import { todayIn } from "@/lib/dates";
import { requireUser } from "@/lib/session";

export async function createHabit(formData: FormData) {
  const name = String(formData.get("name") ?? "").trim().slice(0, 80);
  const target = Number(formData.get("weekly_target") ?? 7);
  if (!name) return;

  const { supabase } = await requireUser();
  await supabase.from("habits").insert({
    name,
    weekly_target: Number.isInteger(target) && target >= 1 && target <= 7 ? target : 7,
  });
  refresh();
}

/** Stamp or un-stamp one day of a habit. */
export async function toggleHabitDay(habitId: string, day: string, on: boolean) {
  const { supabase, timezone } = await requireUser();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(day) || day > todayIn(timezone)) return;

  if (on) {
    await supabase.from("habit_logs").upsert({ habit_id: habitId, day }, { onConflict: "habit_id,day", ignoreDuplicates: true });
  } else {
    await supabase.from("habit_logs").delete().eq("habit_id", habitId).eq("day", day);
  }
  refresh();
}

export async function archiveHabit(habitId: string) {
  const { supabase } = await requireUser();
  await supabase.from("habits").update({ archived: true }).eq("id", habitId);
  refresh();
}

/** Delete a habit and all its check-ins. */
export async function deleteHabit(habitId: string) {
  const { supabase } = await requireUser();
  await supabase.from("habits").delete().eq("id", habitId);
  refresh();
}
