import type { Metadata } from "next";
import { Suspense } from "react";
import { Check, Plus, Trash2 } from "lucide-react";
import { Progress } from "@/components/progress";
import { SubmitButton } from "@/components/submit-button";
import { Empty, PageHeader, Skeleton } from "@/components/ui";
import { fill } from "@/i18n/dictionaries";
import { getDictionary, getLocale, intlLocale } from "@/i18n/server";
import { formatDay } from "@/lib/dates";
import { countdown, getGoalsWithMilestones } from "@/lib/goals";
import { getSession } from "@/lib/session";
import { addMilestone, createGoal, deleteGoal, deleteMilestone, setMilestoneDone } from "./actions";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getDictionary()).goals.title };
}

export default async function GoalsPage() {
  const dict = await getDictionary();
  const t = dict.goals;

  return (
    <>
      <PageHeader title={t.title} />

      <form action={createGoal} className="mb-8 grid gap-3 rounded-2xl border border-rule bg-sheet p-4 sm:grid-cols-[1fr_auto_auto]">
        <label className="sr-only" htmlFor="goal-title">
          {t.placeholder}
        </label>
        <input id="goal-title" name="title" className="field" placeholder={t.placeholder} maxLength={120} required />
        <label className="flex items-center gap-2 text-sm text-ink-soft">
          {t.targetDate}
          <input type="date" name="target_date" className="field w-auto" />
        </label>
        <SubmitButton>
          <Plus aria-hidden size={18} />
          {dict.common.add}
        </SubmitButton>
      </form>

      <Suspense fallback={<Skeleton rows={3} />}>
        <GoalList />
      </Suspense>
    </>
  );
}

async function GoalList() {
  const [dict, locale, { supabase, today }] = await Promise.all([getDictionary(), getLocale(), getSession()]);
  const t = dict.goals;
  const intl = intlLocale(locale);
  const goals = await getGoalsWithMilestones(supabase);

  if (!goals.length) return <Empty>{t.empty}</Empty>;

  return (
    <ul className="grid gap-6 lg:grid-cols-2">
      {goals.map((goal) => {
        const due = countdown(goal.target_date, today, t);
        return (
          <li key={goal.id} className="flex flex-col gap-4 rounded-2xl border border-rule bg-sheet p-5">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2 className="text-lg font-semibold tracking-tight">{goal.title}</h2>
                {goal.target_date && due && (
                  <p className="text-sm">
                    <span className="text-ink-soft">{formatDay(goal.target_date, intl, { day: "numeric", month: "long", year: "numeric" })}</span>{" "}
                    <span className={due.overdue ? "font-semibold text-cinnabar" : "font-semibold text-jade"}>{due.text}</span>
                  </p>
                )}
              </div>
              <form action={deleteGoal.bind(null, goal.id)}>
                <button type="submit" className="btn-quiet" aria-label={`${dict.common.delete}: ${goal.title}`}>
                  <Trash2 aria-hidden size={16} />
                </button>
              </form>
            </div>

            {goal.total > 0 ? (
              <div className="flex flex-col gap-1.5">
                <Progress value={goal.progress} label={goal.title} />
                <p className="num text-sm text-ink-soft">{fill(t.progress, { done: goal.done, total: goal.total })}</p>
              </div>
            ) : (
              <p className="text-sm text-ink-soft">{t.noMilestones}</p>
            )}

            {goal.milestones.length > 0 && (
              <ul>
                {goal.milestones.map((m) => (
                  <li key={m.id} className="group flex items-center gap-3 border-b border-rule py-2 last:border-b-0">
                    <form action={setMilestoneDone.bind(null, m.id, !m.done)}>
                      <button
                        type="submit"
                        aria-pressed={m.done}
                        aria-label={m.title}
                        className={`grid size-5 place-items-center rounded-md border-2 ${m.done ? "border-jade bg-jade text-on-accent" : "border-rule hover:border-jade"}`}
                      >
                        {m.done && <Check aria-hidden size={12} strokeWidth={3} />}
                      </button>
                    </form>
                    <span className={`flex-1 ${m.done ? "text-ink-soft line-through" : ""}`}>{m.title}</span>
                    <form action={deleteMilestone.bind(null, m.id)}>
                      <button
                        type="submit"
                        aria-label={`${dict.common.delete}: ${m.title}`}
                        className="btn-quiet opacity-60 group-hover:opacity-100 focus-visible:opacity-100"
                      >
                        <Trash2 aria-hidden size={14} />
                      </button>
                    </form>
                  </li>
                ))}
              </ul>
            )}

            <form action={addMilestone.bind(null, goal.id)} className="mt-auto flex gap-2">
              <input name="title" className="field" placeholder={t.milestonePlaceholder} aria-label={t.milestonePlaceholder} maxLength={160} required />
              <SubmitButton className="btn shrink-0" aria-label={t.addMilestone}>
                <Plus aria-hidden size={18} />
              </SubmitButton>
            </form>
          </li>
        );
      })}
    </ul>
  );
}
