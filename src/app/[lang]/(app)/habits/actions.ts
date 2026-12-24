"use server";

import { refresh } from "next/cache";
import type { ActionResult } from "@/lib/action";
import { isValidDay, todayIn } from "@/lib/dates";
import { failed, runAction } from "@/lib/run-action";
import { requireUser } from "@/lib/session";

export async function createHabit(formData: FormData): Promise<ActionResult> {
  return runAction(async () => {
    const name = String(formData.get("name") ?? "").trim().slice(0, 80);
    const target = Number(formData.get("weekly_target") ?? 7);
    if (!name) return { error: "invalid_input" };

    const { supabase } = await requireUser();
    const { error } = await supabase.from("habits").insert({
      name,
      weekly_target: Number.isInteger(target) && target >= 1 && target <= 7 ? target : 7,
    });
    if (error) return failed(error);
    refresh();
  });
}

/** Stamp or un-stamp one day of a habit. */
export async function toggleHabitDay(habitId: string, day: string, on: boolean): Promise<ActionResult> {
  return runAction(async () => {
    const { supabase, timezone } = await requireUser();
    if (!isValidDay(day) || day > todayIn(timezone)) return { error: "invalid_date" };

    const { error } = on
      ? await supabase.from("habit_logs").upsert({ habit_id: habitId, day }, { onConflict: "habit_id,day", ignoreDuplicates: true })
      : await supabase.from("habit_logs").delete().eq("habit_id", habitId).eq("day", day);
    if (error) return failed(error);
    refresh();
  });
}

export async function archiveHabit(habitId: string): Promise<ActionResult> {
  return runAction(async () => {
    const { supabase } = await requireUser();
    const { error } = await supabase.from("habits").update({ archived: true }).eq("id", habitId);
    if (error) return failed(error);
    refresh();
    return { undo: { kind: "habit_archive", id: habitId } };
  });
}

export async function restoreHabit(habitId: string): Promise<ActionResult> {
  return runAction(async () => {
    const { supabase } = await requireUser();
    const { error } = await supabase.from("habits").update({ archived: false }).eq("id", habitId);
    if (error) return failed(error);
    refresh();
  });
}

/** Delete a habit and all its check-ins. */
export async function deleteHabit(habitId: string): Promise<ActionResult> {
  return runAction(async () => {
    const { supabase } = await requireUser();
    const { error } = await supabase.from("habits").delete().eq("id", habitId);
    if (error) return failed(error, "delete_failed");
    refresh();
  }, "delete_failed");
}
