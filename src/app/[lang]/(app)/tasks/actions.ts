"use server";

import { refresh } from "next/cache";
import { requireUser } from "@/lib/session";

export async function createTask(formData: FormData) {
  const title = String(formData.get("title") ?? "").trim().slice(0, 200);
  if (!title) return;

  const due = String(formData.get("due_date") ?? "");
  const priority = Number(formData.get("priority") ?? 2);

  const { supabase } = await requireUser();
  await supabase.from("tasks").insert({
    title,
    due_date: /^\d{4}-\d{2}-\d{2}$/.test(due) ? due : null,
    priority: [1, 2, 3].includes(priority) ? priority : 2,
  });
  refresh();
}

export async function setTaskDone(id: string, done: boolean) {
  const { supabase } = await requireUser();
  await supabase
    .from("tasks")
    .update({ done, completed_at: done ? new Date().toISOString() : null })
    .eq("id", id);
  refresh();
}

export async function deleteTask(id: string) {
  const { supabase } = await requireUser();
  await supabase.from("tasks").delete().eq("id", id);
  refresh();
}

/** Change a task's title, due date or priority. An empty date removes it. */
export async function updateTask(id: string, formData: FormData) {
  const title = String(formData.get("title") ?? "").trim().slice(0, 200);
  const due = String(formData.get("due_date") ?? "");
  const priority = Number(formData.get("priority") ?? 2);
  if (!title) return;

  const { supabase } = await requireUser();
  await supabase
    .from("tasks")
    .update({
      title,
      due_date: /^\d{4}-\d{2}-\d{2}$/.test(due) ? due : null,
      priority: [1, 2, 3].includes(priority) ? priority : 2,
    })
    .eq("id", id);
  refresh();
}
