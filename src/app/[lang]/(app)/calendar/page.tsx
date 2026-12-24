import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { ChevronLeft, ChevronRight, Clock, Plus } from "lucide-react";
import { ActionForm } from "@/components/action-form";
import { EventEditor, EventFields } from "@/components/event-editor";
import { SubmitButton } from "@/components/submit-button";
import { TaskRow } from "@/components/task-row";
import { PageHeader, Panel, Skeleton } from "@/components/ui";
import { fill, type Dictionary } from "@/i18n/dictionaries";
import { getDictionary, getLocale, intlLocale } from "@/i18n/server";
import { isMonth, monthGrid, shiftMonth, type Month } from "@/lib/calendar";
import { addDays, formatDay, isValidDay } from "@/lib/dates";
import { must } from "@/lib/paginate";
import { getSession } from "@/lib/session";
import type { CalendarEvent } from "@/lib/supabase/database.types";
import { createTask } from "../tasks/actions";
import { createEvent } from "./actions";
import { Marker, Upcoming } from "@/components/calendar-items";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getDictionary()).calendar.title };
}

export default async function CalendarPage({ searchParams }: PageProps<"/[lang]/calendar">) {
  const dict = await getDictionary();
  return (
    <>
      <PageHeader title={dict.calendar.title} />
      <Suspense
        fallback={
          <div className="grid gap-6 lg:grid-cols-[2fr_1fr]">
            <Skeleton rows={6} />
            <Skeleton rows={4} />
          </div>
        }
      >
        <Calendar searchParams={searchParams} />
      </Suspense>
    </>
  );
}

async function Calendar({ searchParams }: { searchParams: PageProps<"/[lang]/calendar">["searchParams"] }) {
  const [params, dict, locale, { supabase, today }] = await Promise.all([searchParams, getDictionary(), getLocale(), getSession()]);
  const t = dict.calendar;
  const intl = intlLocale(locale);

  const month: Month = isMonth(params.month) ? params.month : today.slice(0, 7);
  const selected =
    isValidDay(params.day) && params.day.startsWith(month)
      ? params.day
      : today.startsWith(month)
        ? today
        : `${month}-01`;

  const weeks = monthGrid(month);
  const from = weeks[0][0];
  const to = weeks.at(-1)!.at(-1)!;
  const horizon = addDays(today, 30);

  const [monthEvents, monthTasks, soonEvents, soonTasks] = await Promise.all([
    supabase.from("events").select("*").gte("date", from).lte("date", to).order("date").order("start_time", { nullsFirst: true }).then(must),
    supabase.from("tasks").select("*").eq("done", false).gte("due_date", from).lte("due_date", to).order("priority").then(must),
    supabase.from("events").select("*").gte("date", today).lte("date", horizon).order("date").order("start_time", { nullsFirst: true }).then(must),
    supabase.from("tasks").select("*").eq("done", false).gte("due_date", today).lte("due_date", horizon).order("due_date").then(must),
  ]);

  const eventsByDay = group(monthEvents ?? [], (e) => e.date);
  const tasksByDay = group(monthTasks ?? [], (task) => task.due_date!);

  const href = (m: Month, day?: string) => `/${locale}/calendar?month=${m}${day ? `&day=${day}` : ""}`;
  const monthTitle = new Intl.DateTimeFormat(intl, { month: "long", year: "numeric", timeZone: "UTC" }).format(new Date(`${month}-01T00:00:00Z`));
  const weekdays = weeks[0].map((d) => formatDay(d, intl, { weekday: "short" }));

  const dayEvents = eventsByDay.get(selected) ?? [];
  const dayTasks = tasksByDay.get(selected) ?? [];

  return (
    <div className="grid items-start gap-6 lg:grid-cols-[2fr_1fr]">
      {/* Month grid */}
      <section className="min-w-0 rounded-2xl border border-hairline bg-sheet p-3 md:p-5">
        <div className="mb-4 flex items-center justify-between gap-2">
          <h2 className="text-xl font-semibold tracking-tight first-letter:uppercase">{monthTitle}</h2>
          <div className="flex items-center gap-1">
            <Link href={href(shiftMonth(month, -1))} scroll={false} aria-label={t.previous} className="btn-quiet border border-rule">
              <ChevronLeft aria-hidden size={18} />
            </Link>
            <Link href={href(today.slice(0, 7), today)} scroll={false} className="btn-quiet border border-rule">
              {t.today}
            </Link>
            <Link href={href(shiftMonth(month, 1))} scroll={false} aria-label={t.next} className="btn-quiet border border-rule">
              <ChevronRight aria-hidden size={18} />
            </Link>
          </div>
        </div>

        <div className="grid grid-cols-7 gap-1 text-center text-xs text-ink-soft" aria-hidden>
          {weekdays.map((w) => (
            <span key={w} className="pb-1 capitalize">
              {w.replace(".", "")}
            </span>
          ))}
        </div>

        <ol className="grid grid-cols-7 gap-1">
          {weeks.flat().map((day) => {
            const inMonth = day.startsWith(month);
            const events = eventsByDay.get(day) ?? [];
            const tasks = tasksByDay.get(day) ?? [];
            const items = [
              ...events.map((e) => ({ key: e.id, title: e.title, kind: e.kind, task: false })),
              ...tasks.map((task) => ({ key: task.id, title: task.title, kind: "task", task: true })),
            ];
            const isToday = day === today;
            const isSelected = day === selected;
            const label = `${formatDay(day, intl, { weekday: "long", day: "numeric", month: "long" })}${items.length ? `: ${items.map((i) => i.title).join(", ")}` : ""}`;
            return (
              <li key={day}>
                <Link
                  href={href(day.slice(0, 7), day)}
                  scroll={false}
                  aria-label={label}
                  title={label}
                  aria-current={isSelected ? "date" : undefined}
                  className={`flex min-h-14 flex-col gap-1 rounded-lg p-1 text-left transition-colors sm:min-h-24 sm:p-1.5 ${
                    isSelected ? "bg-jade-soft" : "hover:bg-paper"
                  } ${inMonth ? "" : "opacity-40"}`}
                >
                  <span
                    className={`num grid size-6 place-items-center self-center rounded-full text-xs sm:self-start ${
                      isToday ? "bg-ink font-semibold text-paper" : "text-ink"
                    }`}
                  >
                    {Number(day.slice(8))}
                  </span>
                  {/* Phones: dots only */}
                  <span className="flex flex-wrap justify-center gap-0.5 sm:hidden" aria-hidden>
                    {items.slice(0, 4).map((i) => (
                      <Marker key={i.key} kind={i.kind} task={i.task} overdue={i.task && day < today} />
                    ))}
                  </span>
                  {/* Larger screens: titles */}
                  <span className="hidden flex-col gap-0.5 sm:flex" aria-hidden>
                    {items.slice(0, 3).map((i) => (
                      <span key={i.key} className="flex items-center gap-1 text-[0.6875rem] leading-tight">
                        <Marker kind={i.kind} task={i.task} overdue={i.task && day < today} />
                        <span className={`truncate ${i.kind === "exam" ? "font-semibold" : ""}`}>{i.title}</span>
                      </span>
                    ))}
                    {items.length > 3 && <span className="text-[0.6875rem] text-ink-soft">{fill(t.more, { n: items.length - 3 })}</span>}
                  </span>
                </Link>
              </li>
            );
          })}
        </ol>

        <ul className="mt-4 flex flex-wrap gap-x-4 gap-y-1 text-xs text-ink-soft">
          {(["exam", "event", "other"] as const).map((k) => (
            <li key={k} className="flex items-center gap-1.5">
              <Marker kind={k} />
              {t.kinds[k]}
            </li>
          ))}
          <li className="flex items-center gap-1.5">
            <Marker task />
            {t.task}
          </li>
        </ul>
      </section>

      <div className="flex flex-col gap-6">
        {/* Selected day */}
        <Panel title={formatDay(selected, intl, { weekday: "long", day: "numeric", month: "long" })} className="[&_h2]:first-letter:uppercase">
          {dayEvents.length + dayTasks.length === 0 ? (
            <p className="mb-4 text-sm text-ink-soft">{t.noItems}</p>
          ) : (
            <ul className="mb-4">
              {dayEvents.map((e) => (
                <EventRow key={e.id} event={e} t={t} saveLabel={dict.common.save} deletedLabel={dict.common.deleted} />
              ))}
              {dayTasks.map((task) => (
                <TaskRow key={task.id} task={task} today={today} t={dict.tasks} common={dict.common} intl={intl} showDelete={false} />
              ))}
            </ul>
          )}

          <details className="group/add rounded-xl border border-hairline" open={dayEvents.length + dayTasks.length === 0}>
            <summary className="flex cursor-pointer list-none items-center gap-2 px-3 py-2.5 text-sm font-medium">
              <Plus aria-hidden size={16} />
              {t.addEvent}
            </summary>
            <ActionForm action={createEvent} className="flex flex-col gap-3 border-t border-hairline p-3">
              <EventFields t={t} date={selected} />
              <SubmitButton>{t.addEvent}</SubmitButton>
            </ActionForm>
          </details>

          <p className="mt-4 mb-1.5 text-sm font-medium">{t.addTask}</p>
          <ActionForm action={createTask} className="flex flex-wrap gap-2">
            <input type="hidden" name="due_date" value={selected} />
            <input type="hidden" name="priority" value="2" />
            <input name="title" className="field min-w-0 flex-1" placeholder={t.taskPlaceholder} aria-label={t.addTask} maxLength={200} required />
            <SubmitButton className="btn shrink-0" aria-label={t.addTask} title={t.addTask}>
              <Plus aria-hidden size={18} />
            </SubmitButton>
          </ActionForm>
        </Panel>

        {/* Next 30 days */}
        <Panel title={t.upcoming}>
          <Upcoming events={soonEvents ?? []} tasks={soonTasks ?? []} today={today} intl={intl} t={t} locale={locale} />
        </Panel>
      </div>
    </div>
  );
}

function EventRow({
  event,
  t,
  saveLabel,
  deletedLabel,
}: {
  event: CalendarEvent;
  t: Dictionary["calendar"];
  saveLabel: string;
  deletedLabel: string;
}) {
  return (
    <li className="group flex items-center gap-3 border-b border-hairline py-2.5 last:border-b-0">
      <span className="grid size-6 place-items-center">
        <Marker kind={event.kind} />
      </span>
      <EventEditor event={event} t={t} saveLabel={saveLabel} deletedLabel={deletedLabel}>
        <span className={`block truncate ${event.kind === "exam" ? "font-semibold" : ""}`}>{event.title}</span>
        <span className="flex items-center gap-2 text-xs text-ink-soft">
          <span>{t.kinds[event.kind] ?? event.kind}</span>
          {event.start_time && (
            <span className="flex items-center gap-1">
              <Clock aria-hidden size={12} />
              {event.start_time.slice(0, 5)}
            </span>
          )}
          {event.notes && <span className="truncate">{event.notes}</span>}
        </span>
      </EventEditor>
    </li>
  );
}

function group<T>(items: T[], keyOf: (item: T) => string): Map<string, T[]> {
  const map = new Map<string, T[]>();
  for (const item of items) {
    const key = keyOf(item);
    map.set(key, [...(map.get(key) ?? []), item]);
  }
  return map;
}
