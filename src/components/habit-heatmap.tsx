"use client";

import { useEffect, useRef, useState } from "react";
import { fill, type Dictionary } from "@/i18n/dictionaries";
import { heatmapWeeks } from "@/lib/heatmap";

/** The last year as a grid of tiny cinnabar seals, one column per week. */
export function HabitHeatmap({
  name,
  logged,
  today,
  months,
  t,
}: {
  name: string;
  logged: ReadonlySet<string>;
  today: string;
  months: string[];
  t: Dictionary["habits"];
}) {
  const scroller = useRef<HTMLDivElement>(null);
  const [picked, setPicked] = useState<string | null>(null);
  const weeks = heatmapWeeks(today);
  const count = weeks.flat().filter((day) => day !== null && logged.has(day)).length;
  const summary = fill(t.yearSummary, { n: count });
  const month = (day: string) => months[Number(day.slice(5, 7)) - 1];
  const describe = (day: string) => `${Number(day.slice(8))} ${month(day)} ${day.slice(0, 4)} · ${logged.has(day) ? t.stamped : t.notStamped}`;

  // Start at the present: the oldest weeks are the ones to scroll for
  useEffect(() => {
    const el = scroller.current;
    if (el) el.scrollLeft = el.scrollWidth;
  }, []);

  return (
    <figure className="mt-5 border-t border-hairline pt-4">
      <figcaption className="mb-2 flex flex-wrap items-baseline justify-between gap-x-3 text-xs text-ink-soft">
        <span>{t.year}</span>
        <span className="num" aria-live="polite">
          {picked ? describe(picked) : summary}
        </span>
      </figcaption>
      <div ref={scroller} tabIndex={0} role="img" aria-label={`${name}: ${summary}`} className="overflow-x-auto pb-1">
        <div className="flex w-max gap-[3px]" aria-hidden>
          {weeks.map((week, i) => {
            const first = week.find((day) => day?.endsWith("-01"));
            return (
              <div key={i} className="flex flex-col gap-[3px]">
                <span className="relative h-4 w-[11px] text-[0.625rem] leading-4 whitespace-nowrap text-ink-soft">
                  {first && i < weeks.length - 2 ? month(first) : ""}
                </span>
                {week.map((day, d) =>
                  day ? (
                    <span
                      key={day}
                      title={describe(day)}
                      onClick={() => setPicked(day)}
                      className={`size-[11px] rounded-[3px] ${logged.has(day) ? "bg-cinnabar" : "bg-hairline/60"} ${
                        day === picked || day === today ? "ring-1 ring-ink" : ""
                      }`}
                    />
                  ) : (
                    <span key={d} className="size-[11px]" />
                  ),
                )}
              </div>
            );
          })}
        </div>
      </div>
    </figure>
  );
}
