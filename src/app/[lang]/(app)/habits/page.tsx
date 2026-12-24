import type { Metadata } from "next";
import { Suspense } from "react";
import { Archive, ArchiveRestore, Plus, Trash2 } from "lucide-react";
import { ActionButton, ConfirmButton } from "@/components/action-button";
import { ActionForm } from "@/components/action-form";
import { HabitTracker } from "@/components/habit-tracker";
import { SubmitButton } from "@/components/submit-button";
import { Empty, PageHeader, Skeleton } from "@/components/ui";
import { fill, type Dictionary } from "@/i18n/dictionaries";
import { getDictionary, getLocale, intlLocale } from "@/i18n/server";
import { monthNames, stripDays } from "@/lib/day-labels";
import { getHabitsWithStats } from "@/lib/habits";
import { getSession } from "@/lib/session";
import { archiveHabit, createHabit, deleteHabit, restoreHabit } from "./actions";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getDictionary()).habits.title };
}

export default async function HabitsPage() {
  const dict = await getDictionary();
  const t = dict.habits;

  return (
    <>
      <PageHeader title={t.title} />

      <ActionForm action={createHabit} className="mb-8 grid gap-3 rounded-2xl border border-hairline bg-sheet p-4 sm:grid-cols-[1fr_auto_auto]">
        <label className="sr-only" htmlFor="habit-name">
          {t.placeholder}
        </label>
        <input id="habit-name" name="name" className="field" placeholder={t.placeholder} maxLength={80} required />
        <label className="flex items-center gap-2 text-sm text-ink-soft">
          {t.weeklyTarget}
          <select name="weekly_target" defaultValue="7" className="field w-auto">
            {[1, 2, 3, 4, 5, 6, 7].map((n) => (
              <option key={n}>{n}</option>
            ))}
          </select>
        </label>
        <SubmitButton>
          <Plus aria-hidden size={18} />
          {dict.common.add}
        </SubmitButton>
      </ActionForm>

      <Suspense fallback={<Skeleton rows={3} />}>
        <HabitList />
      </Suspense>
    </>
  );
}

function DeleteHabit({ id, name, dict, offerArchive }: { id: string; name: string; dict: Dictionary; offerArchive: boolean }) {
  const t = dict.habits;
  return (
    <ConfirmButton
      action={deleteHabit.bind(null, id)}
      label={`${dict.common.delete}: ${name}`}
      title={fill(t.deleteTitle, { name })}
      body={offerArchive ? t.deleteBody : t.deleteArchivedBody}
      confirm={dict.common.delete}
      cancel={dict.feedback.cancel}
      alternative={offerArchive ? { label: t.archiveInstead, action: archiveHabit.bind(null, id), done: t.archivedToast } : undefined}
    >
      <Trash2 aria-hidden size={16} />
    </ConfirmButton>
  );
}

async function HabitList() {
  const [dict, locale, { supabase, today }] = await Promise.all([getDictionary(), getLocale(), getSession()]);
  const t = dict.habits;
  const intl = intlLocale(locale);
  const habits = await getHabitsWithStats(supabase, today);
  const active = habits.filter((h) => !h.archived);
  const archived = habits.filter((h) => h.archived);
  const days = stripDays(today, 14, intl);
  const months = monthNames(intl);

  return (
    <>
      {active.length === 0 && <Empty>{t.empty}</Empty>}
      <ul className="flex flex-col gap-4">
        {active.map((habit) => (
          <li key={habit.id} className="min-w-0 rounded-2xl border border-hairline bg-sheet p-4 sm:p-5">
            <HabitTracker
              variant="card"
              habit={{ id: habit.id, name: habit.name, weekly_target: habit.weekly_target }}
              logged={[...habit.logged]}
              today={today}
              days={days}
              months={months}
              t={t}
              actions={
                <>
                  <ActionButton
                    action={archiveHabit.bind(null, habit.id)}
                    done={t.archivedToast}
                    label={`${t.archive}: ${habit.name}`}
                    title={t.archive}
                  >
                    <Archive aria-hidden size={16} />
                  </ActionButton>
                  <DeleteHabit id={habit.id} name={habit.name} dict={dict} offerArchive />
                </>
              }
            />
          </li>
        ))}
      </ul>

      {archived.length > 0 && (
        <details className="mt-6 rounded-2xl border border-hairline bg-sheet">
          <summary className="flex min-h-11 cursor-pointer items-center px-5 py-2 font-medium">
            {fill(t.archivedList, { n: archived.length })}
          </summary>
          <ul className="border-t border-hairline px-5">
            {archived.map((habit) => (
              <li key={habit.id} className="flex items-center gap-3 border-b border-hairline py-2 last:border-b-0">
                <div className="min-w-0 flex-1">
                  <p className="truncate">{habit.name}</p>
                  <p className="num text-xs text-ink-soft">{fill(t.best, { n: habit.best })}</p>
                </div>
                <ActionButton
                  action={restoreHabit.bind(null, habit.id)}
                  label={`${t.restore}: ${habit.name}`}
                  className="btn-quiet border border-rule"
                >
                  <ArchiveRestore aria-hidden size={16} />
                  {t.restore}
                </ActionButton>
                <DeleteHabit id={habit.id} name={habit.name} dict={dict} offerArchive={false} />
              </li>
            ))}
          </ul>
        </details>
      )}
    </>
  );
}
