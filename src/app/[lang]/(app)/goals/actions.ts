"use server";

import { refresh } from "next/cache";
import type { ActionResult } from "@/lib/action";
import { isValidDay } from "@/lib/dates";
import { failed, runAction } from "@/lib/run-action";
import { requireUser } from "@/lib/session";

export async function createGoal(formData: FormData): Promise<ActionResult> {
  return runAction(async () => {
    const title = String(formData.get("title") ?? "").trim().slice(0, 120);
    const target = String(formData.get("target_date") ?? "");
    if (!title) return { error: "invalid_input" };
    if (target && !isValidDay(target)) return { error: "invalid_date" };

    const { supabase } = await requireUser();
    const { error } = await supabase.from("goals").insert({ title, target_date: target || null });
    if (error) return failed(error);
    refresh();
  });
}

export async function deleteGoal(goalId: string): Promise<ActionResult> {
  return runAction(async () => {
    const { supabase } = await requireUser();
    const { error } = await supabase.from("goals").delete().eq("id", goalId);
    if (error) return failed(error, "delete_failed");
    refresh();
  }, "delete_failed");
}

export async function addMilestone(goalId: string, formData: FormData): Promise<ActionResult> {
  return runAction(async () => {
    const title = String(formData.get("title") ?? "").trim().slice(0, 160);
    if (!title) return { error: "invalid_input" };

    const { supabase } = await requireUser();
    const { error } = await supabase.from("milestones").insert({ goal_id: goalId, title });
    if (error) return failed(error);
    refresh();
  });
}

export async function setMilestoneDone(id: string, done: boolean): Promise<ActionResult> {
  return runAction(async () => {
    const { supabase } = await requireUser();
    const { error } = await supabase.from("milestones").update({ done }).eq("id", id);
    if (error) return failed(error);
    refresh();
  });
}

export async function deleteMilestone(id: string): Promise<ActionResult> {
  return runAction(async () => {
    const { supabase } = await requireUser();
    const { data, error } = await supabase.from("milestones").delete().eq("id", id).select();
    if (error) return failed(error, "delete_failed");
    refresh();
    return data?.[0] ? { undo: { kind: "milestone", row: data[0] } } : {};
  }, "delete_failed");
}
