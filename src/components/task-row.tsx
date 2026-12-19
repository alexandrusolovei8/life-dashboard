import { Check, Trash2 } from "lucide-react";
import { deleteTask, setTaskDone } from "@/app/[lang]/(app)/tasks/actions";
import type { Dictionary } from "@/i18n/dictionaries";
import type { Task } from "@/lib/supabase/database.types";
import { dueLabel } from "@/lib/format";
import { TaskEditor } from "./task-editor";

export function TaskRow({
  task,
  today,
  dict,
  intl,
  showDelete = true,
}: {
  task: Task;
  today: string;
  dict: Dictionary;
  intl: string;
  showDelete?: boolean;
}) {
  const t = dict.tasks;
  const due = dueLabel(task.due_date, today, t, dict.common.noDate, intl);

  return (
    <li className="group flex items-center gap-3 border-b border-rule py-2.5 last:border-b-0">
      <form action={setTaskDone.bind(null, task.id, !task.done)}>
        <button
          type="submit"
          aria-label={task.done ? t.markPending : t.markDone}
          className={`grid size-6 place-items-center rounded-full border-2 transition-colors ${
            task.done ? "border-jade bg-jade text-on-accent" : "border-rule hover:border-jade"
          }`}
        >
          {task.done && <Check aria-hidden size={14} strokeWidth={3} />}
        </button>
      </form>

      <TaskEditor task={task} today={today} t={t} saveLabel={dict.common.save}>
        <span className={`block truncate ${task.done ? "text-ink-soft line-through" : ""}`}>{task.title}</span>
        {!task.done && (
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
        <form action={deleteTask.bind(null, task.id)}>
          <button
            type="submit"
            aria-label={`${dict.common.delete}: ${task.title}`}
            className="btn-quiet opacity-60 group-hover:opacity-100 focus-visible:opacity-100"
          >
            <Trash2 aria-hidden size={16} />
          </button>
        </form>
      )}
    </li>
  );
}
