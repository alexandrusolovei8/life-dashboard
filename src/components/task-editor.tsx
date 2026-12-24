"use client";

import { useRef, useState, type ReactNode } from "react";
import { Pencil } from "lucide-react";
import { updateTask } from "@/app/[lang]/(app)/tasks/actions";
import { fill, type Dictionary } from "@/i18n/dictionaries";
import { addDays } from "@/lib/dates";
import type { Task } from "@/lib/supabase/database.types";
import { ActionForm } from "./action-form";
import { Modal } from "./modal";
import { SubmitButton } from "./submit-button";

/**
 * Edit a task in a dialog: title, due date (with quick picks) and priority.
 * Opens from the pencil button or by tapping the task's title.
 */
export function TaskEditor({
  task,
  today,
  t,
  saveLabel,
  children,
}: {
  task: Task;
  today: string;
  t: Dictionary["tasks"];
  saveLabel: string;
  /** The task's title, rendered as the second way to open the editor */
  children: ReactNode;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [due, setDue] = useState(task.due_date ?? "");

  const open = () => {
    setDue(task.due_date ?? "");
    dialog.current?.showModal();
  };

  const quick: [string, string][] = [
    [t.today, today],
    [t.tomorrow, addDays(today, 1)],
    [t.nextWeek, addDays(today, 7)],
    [t.clearDate, ""],
  ];

  return (
    <>
      <button type="button" onClick={open} className="min-w-0 flex-1 text-left">
        {children}
      </button>
      <button
        type="button"
        onClick={open}
        aria-label={fill(t.editLabel, { title: task.title })}
        className="btn-quiet opacity-60 group-hover:opacity-100 focus-visible:opacity-100"
      >
        <Pencil aria-hidden size={16} />
      </button>

      <Modal ref={dialog} labelledBy={`edit-${task.id}`}>
        <ActionForm action={updateTask.bind(null, task.id)} reset={false} onSuccess={() => dialog.current?.close()} className="flex flex-col gap-4">
          <h2 id={`edit-${task.id}`} className="text-lg font-semibold tracking-tight">
            {t.edit}
          </h2>

          <label className="flex flex-col gap-1.5">
            <span className="text-sm font-medium">{t.titleLabel}</span>
            <input name="title" defaultValue={task.title} maxLength={200} required className="field" />
          </label>

          <div className="flex flex-col gap-1.5">
            <label htmlFor={`due-${task.id}`} className="text-sm font-medium">
              {t.due}
            </label>
            <input
              id={`due-${task.id}`}
              type="date"
              name="due_date"
              value={due}
              onChange={(e) => setDue(e.target.value)}
              className="field"
            />
            <div className="flex flex-wrap gap-1.5">
              {quick.map(([label, value]) => (
                <button
                  key={label}
                  type="button"
                  onClick={() => setDue(value)}
                  aria-pressed={due === value}
                  className={`min-h-11 rounded-full border px-3 py-1 text-xs sm:min-h-8 font-medium transition-colors ${
                    due === value ? "border-ink bg-ink text-paper" : "border-rule text-ink-soft hover:border-ink hover:text-ink"
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          <label className="flex flex-col gap-1.5">
            <span className="text-sm font-medium">{t.priority}</span>
            <select name="priority" defaultValue={String(task.priority)} className="field">
              {[1, 2, 3].map((p) => (
                <option key={p} value={p}>
                  {t.priorities[p]}
                </option>
              ))}
            </select>
          </label>

          <div className="mt-1 flex justify-end gap-2">
            <button type="button" className="btn-quiet" onClick={() => dialog.current?.close()}>
              {t.cancel}
            </button>
            <SubmitButton>{saveLabel}</SubmitButton>
          </div>
        </ActionForm>
      </Modal>
    </>
  );
}
