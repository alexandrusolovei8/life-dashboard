import type { Metadata } from "next";
import { Suspense } from "react";
import { Archive, Plus, Trash2 } from "lucide-react";
import { HabitStrip } from "@/components/habit-strip";
import { SubmitButton } from "@/components/submit-button";
import { Empty, PageHeader, Skeleton } from "@/components/ui";
import { fill } from "@/i18n/dictionaries";
import { getDictionary, getLocale, intlLocale } from "@/i18n/server";
import { getHabitsWithStats } from "@/lib/habits";
import { getSession } from "@/lib/session";
import { archiveHabit, createHabit, deleteHabit } from "./actions";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getDictionary()).habits.title };
}

export default async function HabitsPage() {
  const dict = await getDictionary();
  const t = dict.habits;

  return (
    <>
      <PageHeader title={t.title} />

      <form action={createHabit} className="mb-8 grid gap-3 rounded-2xl border border-rule bg-sheet p-4 sm:grid-cols-[1fr_auto_auto]">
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
      </form>

      <Suspense fallback={<Skeleton rows={3} />}>
        <HabitList />
      </Suspense>
    </>
  );
}

async function HabitList() {
  const [dict, locale, { supabase, today }] = await Promise.all([getDictionary(), getLocale(), getSession()]);
  const t = dict.habits;
  const intl = intlLocale(locale);
  const habits = await getHabitsWithStats(supabase, today);

  if (!habits.length) return <Empty>{t.empty}</Empty>;

  return (
    <ul className="flex flex-col gap-4">
      {habits.map((habit) => (
        <li key={habit.id} className="rounded-2xl border border-rule bg-sheet p-5">
          <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
            <div>
              <h2 className="text-lg font-semibold tracking-tight">{habit.name}</h2>
              <p className="num text-sm text-ink-soft">
                {habit.daily
                  ? `${fill(t.thisWeek, { done: habit.thisWeek, target: habit.weekly_target })} · ${fill(t.best, { n: habit.best })}`
                  : fill(t.streak, { n: habit.streak })}
              </p>
            </div>
            <div className="flex items-center gap-2">
              {habit.daily ? (
                <p className={`num text-xl font-bold ${habit.streak > 0 ? "text-cinnabar" : "text-ink-soft"}`}>
                  {fill(t.streak, { n: habit.streak })}
                </p>
              ) : (
                <p className={`num text-xl font-bold ${habit.thisWeek >= habit.weekly_target ? "text-cinnabar" : "text-ink-soft"}`}>
                  {fill(t.thisWeek, { done: habit.thisWeek, target: habit.weekly_target })}
                </p>
              )}
              <form action={archiveHabit.bind(null, habit.id)}>
                <button type="submit" className="btn-quiet" aria-label={`${t.archive}: ${habit.name}`} title={t.archive}>
                  <Archive aria-hidden size={16} />
                </button>
              </form>
              <form action={deleteHabit.bind(null, habit.id)}>
                <button
                  type="submit"
                  className="btn-quiet"
                  aria-label={`${dict.common.delete}: ${habit.name}`}
                  title={dict.common.delete}
                >
                  <Trash2 aria-hidden size={16} />
                </button>
              </form>
            </div>
          </div>
          <p className="mb-2 text-xs text-ink-soft">{t.last14}</p>
          <HabitStrip habitId={habit.id} habitName={habit.name} logged={habit.logged} today={today} days={14} intl={intl} t={t} />
        </li>
      ))}
    </ul>
  );
}
