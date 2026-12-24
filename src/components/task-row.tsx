import type { Dictionary } from "@/i18n/dictionaries";
import { dueLabel } from "@/lib/format";
import type { Task } from "@/lib/supabase/database.types";
import { TaskItem } from "./task-item";

/** One task in a list. The due date is worded here, on the server. */
export function TaskRow({
  task,
  today,
  t,
  common,
  intl,
  showDelete = true,
}: {
  task: Task;
  today: string;
  t: Dictionary["tasks"];
  common: Dictionary["common"];
  intl: string;
  showDelete?: boolean;
}) {
  const due = dueLabel(task.due_date, today, t, common.noDate, intl);
  return <TaskItem task={task} today={today} due={due} t={t} common={common} showDelete={showDelete} />;
}
