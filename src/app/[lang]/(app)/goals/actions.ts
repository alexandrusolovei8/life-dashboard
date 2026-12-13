"use server";

import { refresh } from "next/cache";
import { requireUser } from "@/lib/session";

export async function createGoal(formData: FormData) {
  const title = String(formData.get("title") ?? "").trim().slice(0, 120);
  const target = String(formData.get("target_date") ?? "");
  if (!title) return;

  const { supabase } = await requireUser();
  await supabase.from("goals").insert({
    title,
    target_date: /^\d{4}-\d{2}-\d{2}$/.test(target) ? target : null,
  });
  refresh();
}

export async function deleteGoal(goalId: string) {
  const { supabase } = await requireUser();
  await supabase.from("goals").delete().eq("id", goalId);
  refresh();
}

export async function addMilestone(goalId: string, formData: FormData) {
  const title = String(formData.get("title") ?? "").trim().slice(0, 160);
  if (!title) return;

  const { supabase } = await requireUser();
  await supabase.from("milestones").insert({ goal_id: goalId, title });
  refresh();
}

export async function setMilestoneDone(id: string, done: boolean) {
  const { supabase } = await requireUser();
  await supabase.from("milestones").update({ done }).eq("id", id);
  refresh();
}

export async function deleteMilestone(id: string) {
  const { supabase } = await requireUser();
  await supabase.from("milestones").delete().eq("id", id);
  refresh();
}
