import type { Metadata } from "next";
import { Suspense } from "react";
import { Plus } from "lucide-react";
import { ActionForm } from "@/components/action-form";
import { SubmitButton } from "@/components/submit-button";
import { TaskRow } from "@/components/task-row";
import { Empty, PageHeader, Panel, Skeleton } from "@/components/ui";
import { getDictionary, getLocale, intlLocale } from "@/i18n/server";
import { must } from "@/lib/paginate";
import { getSession } from "@/lib/session";
import type { Task } from "@/lib/supabase/database.types";
import { createTask } from "./actions";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getDictionary()).tasks.title };
}

export default async function TasksPage() {
  const dict = await getDictionary();
  const t = dict.tasks;

  return (
    <>
      <PageHeader title={t.title} />

      <ActionForm action={createTask} className="mb-8 grid gap-3 rounded-2xl border border-hairline bg-sheet p-4 sm:grid-cols-[1fr_auto_auto_auto]">
        <label className="sr-only" htmlFor="task-title">
          {t.placeholder}
        </label>
        <input id="task-title" name="title" className="field" placeholder={t.placeholder} maxLength={200} required />
        <label className="flex items-center gap-2 text-sm text-ink-soft">
          <span className="sr-only sm:not-sr-only">{t.due}</span>
          <input type="date" name="due_date" className="field w-auto" aria-label={t.due} />
        </label>
        <select name="priority" defaultValue="2" className="field w-auto" aria-label={t.priority}>
          {[1, 2, 3].map((p) => (
            <option key={p} value={p}>
              {t.priorities[p]}
            </option>
          ))}
        </select>
        <SubmitButton>
          <Plus aria-hidden size={18} />
          {dict.common.add}
        </SubmitButton>
      </ActionForm>

      <Suspense
        fallback={
          <Panel title={t.pending}>
            <Skeleton rows={4} />
          </Panel>
        }
      >
        <TaskLists />
      </Suspense>
    </>
  );
}

async function TaskLists() {
  const [dict, locale, { supabase, today }] = await Promise.all([getDictionary(), getLocale(), getSession()]);
  const t = dict.tasks;
  const intl = intlLocale(locale);

  const [pending, done] = await Promise.all([
    supabase
      .from("tasks")
      .select("*")
      .eq("done", false)
      .order("due_date", { ascending: true, nullsFirst: false })
      .order("priority", { ascending: true })
      .order("created_at", { ascending: true })
      .then(must),
    supabase.from("tasks").select("*").eq("done", true).order("completed_at", { ascending: false }).limit(20).then(must),
  ]);

  return (
    <div className="grid gap-6 lg:grid-cols-[3fr_2fr]">
      <Panel title={`${t.pending} (${pending?.length ?? 0})`}>
        {pending?.length ? (
          <ul>
            {pending.map((task: Task) => (
              <TaskRow key={task.id} task={task} today={today} t={t} common={dict.common} intl={intl} />
            ))}
          </ul>
        ) : (
          <Empty>{t.empty}</Empty>
        )}
      </Panel>

      <Panel title={t.done}>
        {done?.length ? (
          <ul>
            {done.map((task: Task) => (
              <TaskRow key={task.id} task={task} today={today} t={t} common={dict.common} intl={intl} />
            ))}
          </ul>
        ) : (
          <Empty>{t.doneEmpty}</Empty>
        )}
      </Panel>
    </div>
  );
}
