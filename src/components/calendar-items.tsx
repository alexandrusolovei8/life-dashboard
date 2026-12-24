import Link from "next/link";
import { fill, type Dictionary } from "@/i18n/dictionaries";
import { diffDays, formatDay } from "@/lib/dates";
import type { CalendarEvent, Task } from "@/lib/supabase/database.types";

/** Colour of an item's marker: exams in cinnabar, events in jade, the rest quiet. */
const KIND_DOT: Record<string, string> = {
  exam: "bg-cinnabar",
  event: "bg-jade",
  other: "bg-ink-soft",
};

export function Marker({ kind, task, overdue }: { kind?: string; task?: boolean; overdue?: boolean }) {
  if (task) {
    return <span aria-hidden className={`size-2 shrink-0 rounded-full border-[1.5px] ${overdue ? "border-cinnabar" : "border-ink-soft"}`} />;
  }
  return <span aria-hidden className={`size-2 shrink-0 rounded-full ${KIND_DOT[kind ?? "other"] ?? KIND_DOT.other}`} />;
}

/** The next stretch of exams, events and tasks with a due date, soonest first. */
export function Upcoming({
  events,
  tasks,
  today,
  intl,
  t,
  locale,
  limit = 10,
}: {
  events: CalendarEvent[];
  tasks: Task[];
  today: string;
  intl: string;
  t: Dictionary["calendar"];
  locale: string;
  limit?: number;
}) {
  const items = [
    ...events.map((e) => ({ id: e.id, date: e.date, title: e.title, kind: e.kind, time: e.start_time, task: false })),
    ...tasks.map((task) => ({ id: task.id, date: task.due_date!, title: task.title, kind: "task", time: null, task: true })),
  ]
    .sort((a, b) => a.date.localeCompare(b.date) || Number(a.task) - Number(b.task))
    .slice(0, limit);

  if (!items.length) return <p className="text-sm text-ink-soft">{t.upcomingEmpty}</p>;

  const when = (date: string) => {
    const days = diffDays(today, date);
    if (days === 0) return t.today;
    if (days === 1) return t.tomorrow;
    return fill(t.inDays, { n: days });
  };

  return (
    <ul className="flex flex-col">
      {items.map((i) => (
        <li key={i.id}>
          <Link
            href={`/${locale}/calendar?month=${i.date.slice(0, 7)}&day=${i.date}`}
            className="flex min-h-11 items-center gap-3 rounded-lg px-1 py-2 hover:bg-paper"
          >
            <Marker kind={i.kind} task={i.task} />
            <span className="min-w-0 flex-1">
              <span className={`block truncate ${i.kind === "exam" ? "font-semibold" : ""}`}>{i.title}</span>
              <span className="text-xs text-ink-soft">
                {formatDay(i.date, intl, { weekday: "short", day: "numeric", month: "short" })}
                {i.time ? ` · ${i.time.slice(0, 5)}` : ""}
                {!i.task && ` · ${t.kinds[i.kind] ?? i.kind}`}
              </span>
            </span>
            <span className={`shrink-0 text-xs font-semibold ${diffDays(today, i.date) <= 3 && i.kind === "exam" ? "text-cinnabar" : "text-ink-soft"}`}>
              {when(i.date)}
            </span>
          </Link>
        </li>
      ))}
    </ul>
  );
}

