import Link from "next/link";
import { cache, Suspense } from "react";
import { CategoryBars } from "@/components/category-bars";
import { HabitTracker } from "@/components/habit-tracker";
import { Progress } from "@/components/progress";
import { TaskRow } from "@/components/task-row";
import { Upcoming } from "@/components/calendar-items";
import { Empty, Panel, Skeleton } from "@/components/ui";
import { fill } from "@/i18n/dictionaries";
import { getDictionary, getLocale, intlLocale } from "@/i18n/server";
import { formatMoney } from "@/lib/currency";
import { addDays, diffDays, formatDay } from "@/lib/dates";
import { monthWindows, summarize } from "@/lib/expenses";
import { countdown, getGoalsWithMilestones } from "@/lib/goals";
import { stripDays } from "@/lib/day-labels";
import { getHabitsWithStats } from "@/lib/habits";
import { must } from "@/lib/paginate";
import { getExpenses } from "@/lib/queries";
import { getRates } from "@/lib/rates";
import { getSession } from "@/lib/session";

// Each of these is needed by the summary strip and by its own panel: cache()
// makes one request share a single query.
const activeHabits = cache(async () => {
  const { supabase, today } = await getSession();
  return (await getHabitsWithStats(supabase, today)).filter((h) => !h.archived);
});

const dueTasks = cache(async () => {
  const { supabase, today } = await getSession();
  return must(await supabase.from("tasks").select("*").eq("done", false).lte("due_date", today).order("due_date").order("priority")) ?? [];
});

const monthSummary = cache(async () => {
  const { supabase, today, baseCurrency } = await getSession();
  const [rows, { rates, live }] = await Promise.all([getExpenses(supabase, monthWindows(today).lastMonth, today), getRates(baseCurrency)]);
  return { ...summarize(rows, today, baseCurrency, rates), live };
});

const nextEvents = cache(async () => {
  const { supabase, today } = await getSession();
  const { data } = await supabase
    .from("events")
    .select("*")
    .gte("date", today)
    .lte("date", addDays(today, 30))
    .order("date")
    .order("start_time", { nullsFirst: true })
    .limit(5);
  return data ?? [];
});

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
      <header className="mb-6">
        <h1 className="text-2xl font-bold tracking-tight md:text-3xl">{dict.overview.title}</h1>
        <Suspense fallback={<p className="h-6" />}>
          <TodayDate />
        </Suspense>
      </header>

      <Suspense fallback={<div className="mb-6 h-24 animate-pulse rounded-2xl bg-hairline/50 motion-reduce:animate-none" aria-hidden />}>
        <Summary />
      </Suspense>

      <div className="grid items-start gap-6 lg:grid-cols-[3fr_2fr]">
        <div className="flex min-w-0 flex-col gap-6">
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

        <div className="flex min-w-0 flex-col gap-6">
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

/** Four numbers that answer "how is today going?" at a glance. */
async function Summary() {
  const [dict, locale, { today, baseCurrency }, habits, tasks, month, events] = await Promise.all([
    getDictionary(),
    getLocale(),
    getSession(),
    activeHabits(),
    dueTasks(),
    monthSummary(),
    nextEvents(),
  ]);
  const t = dict.kpi;
  const intl = intlLocale(locale);
  const stamped = habits.filter((h) => h.logged.has(today)).length;
  const overdue = tasks.filter((task) => task.due_date && task.due_date < today).length;
  const next = events[0];
  const inDays = next ? diffDays(today, next.date) : 0;
  const delta =
    month.change === null
      ? t.noComparison
      : `${month.change > 0 ? "▲" : "▼"} ${new Intl.NumberFormat(intl, { style: "percent", maximumFractionDigits: 0 }).format(
          Math.abs(month.change),
        )} ${t.vsLastMonth}`;

  const tiles = [
    { href: "/habits", label: t.habits, value: habits.length ? `${stamped}/${habits.length}` : "—", note: t.habitsNote },
    { href: "/tasks", label: t.tasks, value: String(tasks.length), note: fill(dict.overview.overdue, { n: overdue }), alert: overdue > 0 },
    { href: "/expenses", label: t.spend, value: formatMoney(month.total, baseCurrency, intl), note: delta },
    {
      href: next ? `/calendar?month=${next.date.slice(0, 7)}&day=${next.date}` : "/calendar",
      label: t.next,
      value: next ? next.title : t.nothing,
      note: next
        ? `${inDays === 0 ? dict.calendar.today : inDays === 1 ? dict.calendar.tomorrow : fill(dict.calendar.inDays, { n: inDays })} · ${formatDay(next.date, intl, { day: "numeric", month: "short" })}`
        : "",
      text: Boolean(next),
    },
  ];

  return (
    <ul className="mb-6 grid grid-cols-2 gap-3 lg:grid-cols-4">
      {tiles.map((tile) => (
        <li key={tile.label} className="min-w-0">
          <Link
            href={`/${locale}${tile.href}`}
            className="flex h-full flex-col gap-0.5 rounded-2xl border border-hairline bg-sheet px-4 py-3 hover:border-rule"
          >
            <span className="text-xs text-ink-soft">{tile.label}</span>
            <span className={`font-bold tracking-tight ${tile.text ? "line-clamp-2 text-base leading-snug" : "truncate text-xl"}`}>{tile.value}</span>
            <span className={`text-xs ${tile.alert ? "font-semibold text-cinnabar" : "text-ink-soft"}`}>{tile.note}</span>
          </Link>
        </li>
      ))}
    </ul>
  );
}

async function HabitsToday() {
  const [dict, locale, { today }, habits] = await Promise.all([getDictionary(), getLocale(), getSession(), activeHabits()]);
  if (!habits.length) return <Empty>{dict.overview.habitsEmpty}</Empty>;
  const days = stripDays(today, 7, intlLocale(locale));

  return (
    <ul className="flex flex-col gap-5">
      {habits.map((h) => (
        <li key={h.id}>
          <HabitTracker
            variant="compact"
            habit={{ id: h.id, name: h.name, weekly_target: h.weekly_target }}
            logged={[...h.logged]}
            today={today}
            days={days}
            t={dict.habits}
          />
        </li>
      ))}
    </ul>
  );
}

async function TasksToday() {
  const [dict, locale, { today }, tasks] = await Promise.all([getDictionary(), getLocale(), getSession(), dueTasks()]);
  if (!tasks.length) return <Empty>{dict.overview.tasksTodayEmpty}</Empty>;

  return (
    <ul>
      {tasks.map((task) => (
        <TaskRow key={task.id} task={task} today={today} t={dict.tasks} common={dict.common} intl={intlLocale(locale)} showDelete={false} />
      ))}
    </ul>
  );
}

async function MonthSpending() {
  const [dict, locale, { baseCurrency }, summary] = await Promise.all([getDictionary(), getLocale(), getSession(), monthSummary()]);
  const intl = intlLocale(locale);
  const total = formatMoney(summary.total, baseCurrency, intl);

  return (
    <div className="flex flex-col gap-4">
      <div>
        {/* Long amounts (thousands of CNY, VND…) step down so they stay inside the card */}
        <p className={`${total.length > 9 ? "text-2xl" : "text-3xl"} font-bold tracking-tight break-words`}>{total}</p>
        <p className="text-sm text-ink-soft">{fill(dict.overview.expensesCount, { n: summary.count })}</p>
        {!summary.live && <p className="mt-1 text-xs text-ink-soft">{dict.expenses.ratesOffline}</p>}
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
  const [dict, locale, { today }, events] = await Promise.all([getDictionary(), getLocale(), getSession(), nextEvents()]);
  if (!events.length) return <Empty>{dict.overview.upcomingEmpty}</Empty>;
  return <Upcoming events={events} tasks={[]} today={today} intl={intlLocale(locale)} t={dict.calendar} locale={locale} limit={5} />;
}
