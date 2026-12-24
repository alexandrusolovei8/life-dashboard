"use server";

import { refresh } from "next/cache";
import type { ActionResult } from "@/lib/action";
import { isValidDay } from "@/lib/dates";
import { failed, runAction } from "@/lib/run-action";
import { requireUser } from "@/lib/session";

/** Title, due date and priority from a task form. An empty date means none. */
function readTask(formData: FormData) {
  const title = String(formData.get("title") ?? "").trim().slice(0, 200);
  const due = String(formData.get("due_date") ?? "");
  const priority = Number(formData.get("priority") ?? 2);
  if (!title) return { error: "invalid_input" as const };
  if (due && !isValidDay(due)) return { error: "invalid_date" as const };
  return { task: { title, due_date: due || null, priority: [1, 2, 3].includes(priority) ? priority : 2 } };
}

export async function createTask(formData: FormData): Promise<ActionResult> {
  return runAction(async () => {
    const { task, error: invalid } = readTask(formData);
    if (!task) return { error: invalid };

    const { supabase } = await requireUser();
    const { error } = await supabase.from("tasks").insert(task);
    if (error) return failed(error);
    refresh();
  });
}

export async function setTaskDone(id: string, done: boolean): Promise<ActionResult> {
  return runAction(async () => {
    const { supabase } = await requireUser();
    const { error } = await supabase
      .from("tasks")
      .update({ done, completed_at: done ? new Date().toISOString() : null })
      .eq("id", id);
    if (error) return failed(error);
    refresh();
  });
}

export async function deleteTask(id: string): Promise<ActionResult> {
  return runAction(async () => {
    const { supabase } = await requireUser();
    const { data, error } = await supabase.from("tasks").delete().eq("id", id).select();
    if (error) return failed(error, "delete_failed");
    refresh();
    return data?.[0] ? { undo: { kind: "task", row: data[0] } } : {};
  }, "delete_failed");
}

/** Change a task's title, due date or priority. */
export async function updateTask(id: string, formData: FormData): Promise<ActionResult> {
  return runAction(async () => {
    const { task, error: invalid } = readTask(formData);
    if (!task) return { error: invalid };

    const { supabase } = await requireUser();
    const { error } = await supabase.from("tasks").update(task).eq("id", id);
    if (error) return failed(error);
    refresh();
  });
}
