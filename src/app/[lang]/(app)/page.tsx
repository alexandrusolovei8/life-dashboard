import Link from "next/link";
import { Suspense } from "react";
import { CategoryBars } from "@/components/category-bars";
import { HabitStrip } from "@/components/habit-strip";
import { Progress } from "@/components/progress";
import { TaskRow } from "@/components/task-row";
import { Upcoming } from "@/components/calendar-items";
import { Empty, Panel, Skeleton } from "@/components/ui";
import { fill } from "@/i18n/dictionaries";
import { getDictionary, getLocale, intlLocale } from "@/i18n/server";
import { formatMoney } from "@/lib/currency";
import { addDays, formatDay } from "@/lib/dates";
import { monthWindows, summarize } from "@/lib/expenses";
import { countdown, getGoalsWithMilestones } from "@/lib/goals";
import { getHabitsWithStats } from "@/lib/habits";
import { getRates } from "@/lib/rates";
import { getSession } from "@/lib/session";

export default async function OverviewPage() {
  const dict = await getDictionary();
  const locale = await getLocale();
  const seeAll = (href: string) => (
    <Link href={`/${locale}${href}`} className="text-sm font-medium text-jade underline-offset-4 hover:underline">
      {dict.common.seeAll}
    </Link>
  );

  return (
    <>
      <header className="mb-8">
        <h1 className="text-2xl font-bold tracking-tight md:text-3xl">{dict.overview.title}</h1>
        <Suspense fallback={<p className="h-6" />}>
          <TodayDate />
        </Suspense>
      </header>

      <div className="grid items-start gap-6 lg:grid-cols-[3fr_2fr]">
        <div className="flex flex-col gap-6">
          <Panel title={dict.overview.habitsToday} action={seeAll("/habits")}>
            <Suspense fallback={<Skeleton rows={2} />}>
              <HabitsToday />
            </Suspense>
          </Panel>
          <Panel title={dict.overview.tasksToday} action={seeAll("/tasks")}>
            <Suspense fallback={<Skeleton rows={3} />}>
              <TasksToday />
            </Suspense>
          </Panel>
        </div>

        <div className="flex flex-col gap-6">
          <Panel title={dict.overview.spentThisMonth} action={seeAll("/expenses")}>
            <Suspense fallback={<Skeleton rows={3} />}>
              <MonthSpending />
            </Suspense>
          </Panel>
          <Panel title={dict.overview.upcomingTitle} action={seeAll("/calendar")}>
            <Suspense fallback={<Skeleton rows={2} />}>
              <UpcomingEvents />
            </Suspense>
          </Panel>
          <Panel title={dict.overview.goalsTitle} action={seeAll("/goals")}>
            <Suspense fallback={<Skeleton rows={2} />}>
              <GoalsSummary />
            </Suspense>
          </Panel>
        </div>
      </div>
    </>
  );
}

async function TodayDate() {
  const [{ today }, locale] = await Promise.all([getSession(), getLocale()]);
  const text = formatDay(today, intlLocale(locale), { weekday: "long", day: "numeric", month: "long" });
  return <p className="mt-1 text-lg text-ink-soft first-letter:uppercase">{text}</p>;
}

async function HabitsToday() {
  const [dict, locale, { supabase, today }] = await Promise.all([getDictionary(), getLocale(), getSession()]);
  const habits = await getHabitsWithStats(supabase, today);
  if (!habits.length) return <Empty>{dict.overview.habitsEmpty}</Empty>;

  return (
    <ul className="flex flex-col gap-5">
      {habits.map((h) => (
        <li key={h.id} className="flex flex-col gap-2">
          <div className="flex items-baseline justify-between gap-3">
            <p className="font-medium">{h.name}</p>
            {h.daily ? (
              <p className={`num text-sm font-semibold ${h.streak ? "text-cinnabar" : "text-ink-soft"}`}>
                {fill(dict.habits.streak, { n: h.streak })}
              </p>
            ) : (
              <p className={`num text-sm font-semibold ${h.thisWeek >= h.weekly_target ? "text-cinnabar" : "text-ink-soft"}`}>
                {fill(dict.habits.thisWeek, { done: h.thisWeek, target: h.weekly_target })}
              </p>
            )}
          </div>
          <HabitStrip habitId={h.id} habitName={h.name} logged={h.logged} today={today} days={7} intl={intlLocale(locale)} t={dict.habits} />
        </li>
      ))}
    </ul>
  );
}

async function TasksToday() {
  const [dict, locale, { supabase, today }] = await Promise.all([getDictionary(), getLocale(), getSession()]);
  const { data: tasks } = await supabase
    .from("tasks")
    .select("*")
    .eq("done", false)
    .lte("due_date", today)
    .order("due_date")
    .order("priority");

  if (!tasks?.length) return <Empty>{dict.overview.tasksTodayEmpty}</Empty>;
  const overdue = tasks.filter((t) => t.due_date && t.due_date < today).length;

  return (
    <>
      {overdue > 0 && <p className="mb-2 text-sm font-semibold text-cinnabar">{fill(dict.overview.overdue, { n: overdue })}</p>}
      <ul>
        {tasks.map((task) => (
          <TaskRow key={task.id} task={task} today={today} dict={dict} intl={intlLocale(locale)} showDelete={false} />
        ))}
      </ul>
    </>
  );
}

async function MonthSpending() {
  const [dict, locale, { supabase, today, baseCurrency }] = await Promise.all([getDictionary(), getLocale(), getSession()]);
  const intl = intlLocale(locale);
  const [{ data: rows }, { rates }] = await Promise.all([
    supabase.from("expenses").select("*").gte("spent_on", monthWindows(today).lastMonth).lte("spent_on", today),
    getRates(baseCurrency),
  ]);
  const summary = summarize(rows ?? [], today, baseCurrency, rates);

  return (
    <div className="flex flex-col gap-4">
      <div>
        <p className="text-3xl font-bold tracking-tight">{formatMoney(summary.total, baseCurrency, intl)}</p>
        <p className="text-sm text-ink-soft">{fill(dict.overview.expensesCount, { n: summary.count })}</p>
      </div>
      {summary.categories.length > 0 && (
        <CategoryBars data={summary.categories} labels={dict.expenses.categories} columns={dict.expenses.columns} currency={baseCurrency} intl={intl} limit={4} />
      )}
    </div>
  );
}

async function GoalsSummary() {
  const [dict, { supabase, today }] = await Promise.all([getDictionary(), getSession()]);
  // Unfinished goals first; completed ones stay visible after them
  const all = await getGoalsWithMilestones(supabase);
  const isComplete = (g: (typeof all)[number]) => g.total > 0 && g.done === g.total;
  const goals = [...all.filter((g) => !isComplete(g)), ...all.filter(isComplete)].slice(0, 4);
  if (!goals.length) return <Empty>{dict.overview.goalsEmpty}</Empty>;

  return (
    <ul className="flex flex-col gap-4">
      {goals.map((g) => {
        const complete = isComplete(g);
        const due = complete ? { text: dict.goals.completed, overdue: false } : countdown(g.target_date, today, dict.goals);
        return (
          <li key={g.id} className="flex flex-col gap-1.5">
            <div className="flex items-baseline justify-between gap-3">
              <p className="font-medium">{g.title}</p>
              {due && (
                <p className={`shrink-0 text-xs font-semibold ${due.overdue ? "text-cinnabar" : complete ? "text-jade" : "text-ink-soft"}`}>
                  {due.text}
                </p>
              )}
            </div>
            <Progress value={g.progress} label={g.title} />
            <p className="num text-xs text-ink-soft">{fill(dict.goals.progress, { done: g.done, total: g.total })}</p>
          </li>
        );
      })}
    </ul>
  );
}

async function UpcomingEvents() {
  const [dict, locale, { supabase, today }] = await Promise.all([getDictionary(), getLocale(), getSession()]);
  const { data: events } = await supabase
    .from("events")
    .select("*")
    .gte("date", today)
    .lte("date", addDays(today, 30))
    .order("date")
    .order("start_time", { nullsFirst: true })
    .limit(5);

  if (!events?.length) return <Empty>{dict.overview.upcomingEmpty}</Empty>;
  return <Upcoming events={events} tasks={[]} today={today} intl={intlLocale(locale)} t={dict.calendar} locale={locale} limit={5} />;
}
