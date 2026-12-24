"use client";

import { useOptimistic } from "react";
import { Check, Trash2 } from "lucide-react";
import { unstable_rethrow } from "next/navigation";
import { deleteTask, setTaskDone } from "@/app/[lang]/(app)/tasks/actions";
import type { Dictionary } from "@/i18n/dictionaries";
import type { dueLabel } from "@/lib/format";
import type { Task } from "@/lib/supabase/database.types";
import { ActionButton } from "./action-button";
import { TaskEditor } from "./task-editor";
import { useToast } from "./toast";

export function TaskItem({
  task,
  today,
  due,
  t,
  common,
  showDelete,
}: {
  task: Task;
  today: string;
  due: ReturnType<typeof dueLabel>;
  t: Dictionary["tasks"];
  common: Dictionary["common"];
  showDelete: boolean;
}) {
  // Ticks at once; if saving fails it flips back and says why
  const [done, setOptimisticDone] = useOptimistic(task.done);
  const toast = useToast();

  async function toggle() {
    setOptimisticDone(!done);
    try {
      const result = await setTaskDone(task.id, !done);
      if (result.error) toast.error(result.error);
    } catch (thrown) {
      unstable_rethrow(thrown);
      toast.error("save_failed");
    }
  }

  return (
    <li className="group flex items-center gap-1.5 border-b border-hairline py-1 last:border-b-0">
      <form action={toggle}>
        <button type="submit" aria-pressed={done} aria-label={`${done ? t.markPending : t.markDone}: ${task.title}`} className="grid size-11 place-items-center">
          <span
            className={`grid size-6 place-items-center rounded-full border-2 transition-colors ${
              done ? "border-jade bg-jade text-on-accent" : "border-rule hover:border-jade"
            }`}
          >
            {done && <Check aria-hidden size={14} strokeWidth={3} />}
          </span>
        </button>
      </form>

      <TaskEditor task={task} today={today} t={t} saveLabel={common.save}>
        <span className={`block truncate ${done ? "text-ink-soft line-through" : ""}`}>{task.title}</span>
        {!done && (
          <span className="flex gap-2 text-xs">
            <span
              className={
                due.tone === "overdue" ? "font-semibold text-cinnabar" : due.tone === "soon" ? "font-semibold text-jade" : "text-ink-soft"
              }
            >
              {due.text}
            </span>
            {task.priority === 1 && <span className="font-semibold text-ink">{t.priorities[1]}</span>}
          </span>
        )}
      </TaskEditor>

      {showDelete && (
        <ActionButton
          action={deleteTask.bind(null, task.id)}
          done={common.deleted}
          label={`${common.delete}: ${task.title}`}
          className="btn-quiet opacity-70 group-hover:opacity-100 focus-visible:opacity-100"
        >
          <Trash2 aria-hidden size={16} />
        </ActionButton>
      )}
    </li>
  );
}
