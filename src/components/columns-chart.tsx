"use client";

import { useState } from "react";
export type Column = {
  month: string;
  amount: number;
  /** Texts formatted on the server: the browser's locale data can differ from Node's */
  short: string;
  long: string;
  value: string;
  compact: string;
};

/**
 * Spending per month as columns. One series, one hue; the highest month and
 * the current month carry a value label, the rest show theirs on hover,
 * keyboard focus or a tap. A hidden table gives screen readers the numbers.
 */
export function ColumnsChart({ data, caption, hint }: { data: Column[]; caption: string; hint: string }) {
  const [picked, setPicked] = useState<string | null>(null);
  const max = Math.max(...data.map((d) => d.amount), 0);
  const describe = (d: Column) => `${d.long}: ${d.value}`;
  const current = data[data.length - 1]?.month;
  const selected = data.find((d) => d.month === picked);

  return (
    <figure>
      <div className="relative flex h-44 items-end gap-2 border-b border-hairline pt-6">
        {/* Recessive guide at the highest month */}
        <div className="absolute inset-x-0 top-6 border-t border-dashed border-hairline" aria-hidden />
        {data.map((d) => {
          const height = max ? (d.amount / max) * 100 : 0;
          const showLabel = d.month === picked || (!picked && d.amount > 0 && (d.amount === max || d.month === current));
          return (
            <button
              type="button"
              key={d.month}
              onClick={() => setPicked(d.month === picked ? null : d.month)}
              aria-pressed={d.month === picked}
              aria-label={describe(d)}
              title={describe(d)}
              className="group relative flex h-full flex-1 flex-col justify-end outline-offset-4"
            >
              <span
                aria-hidden
                className={`num pointer-events-none absolute inset-x-0 -translate-y-1 text-center text-xs font-semibold whitespace-nowrap ${
                  showLabel ? "" : "opacity-0 group-hover:opacity-100 group-focus-visible:opacity-100"
                }`}
                style={{ bottom: `${height}%` }}
              >
                {d.compact}
              </span>
              <span
                className={`mx-auto w-full max-w-12 rounded-t-[4px] transition-[filter] group-hover:brightness-110 ${
                  d.amount > 0 ? "bg-jade" : "bg-transparent"
                } ${picked && d.month !== picked ? "opacity-55" : ""}`}
                style={{ height: `${Math.max(height, d.amount > 0 ? 2 : 0)}%` }}
              />
            </button>
          );
        })}
      </div>
      <div className="mt-2 flex gap-2" aria-hidden>
        {data.map(({ month, short }) => (
          <span key={month} className={`flex-1 text-center text-xs ${month === current ? "font-semibold text-ink" : "text-ink-soft"}`}>
            {short}
          </span>
        ))}
      </div>
      <p className="num mt-2 text-xs text-ink-soft" aria-live="polite">
        {selected ? describe(selected) : hint}
      </p>
      <table className="sr-only">
        <caption>{caption}</caption>
        <tbody>
          {data.map((d) => (
            <tr key={d.month}>
              <th scope="row">{d.long}</th>
              <td>{d.value}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </figure>
  );
}
