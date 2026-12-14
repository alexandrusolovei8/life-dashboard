import { formatMoney } from "@/lib/currency";

/**
 * Spending per month as columns. One series, one hue; the highest month
 * and the current month carry a value label, the rest show theirs on
 * hover or keyboard focus. A hidden table gives screen readers the numbers.
 */
export function MonthlyColumns({
  data,
  currency,
  intl,
  caption,
}: {
  data: { month: string; amount: number }[];
  currency: string;
  intl: string;
  caption: string;
}) {
  const max = Math.max(...data.map((d) => d.amount), 0);
  const label = (month: string, style: "short" | "long") =>
    new Intl.DateTimeFormat(intl, { month: style, year: style === "long" ? "numeric" : undefined, timeZone: "UTC" }).format(
      new Date(`${month}-01T00:00:00Z`),
    );
  const compact = (amount: number) =>
    new Intl.NumberFormat(intl, { style: "currency", currency, notation: "compact", maximumFractionDigits: 1 }).format(amount);
  const current = data[data.length - 1]?.month;

  return (
    <figure>
      <div className="relative flex h-44 items-end gap-2 border-b border-rule pt-6" aria-hidden>
        {/* Recessive guide at the highest month */}
        <div className="absolute inset-x-0 top-6 border-t border-dashed border-rule" />
        {data.map(({ month, amount }) => {
          const height = max ? (amount / max) * 100 : 0;
          const showLabel = amount > 0 && (amount === max || month === current);
          return (
            <div
              key={month}
              tabIndex={0}
              className="group relative flex h-full flex-1 flex-col justify-end outline-offset-4"
              title={`${label(month, "long")}: ${formatMoney(amount, currency, intl)}`}
            >
              <span
                className={`num pointer-events-none absolute inset-x-0 -translate-y-1 text-center text-xs font-semibold whitespace-nowrap ${
                  showLabel ? "" : "opacity-0 group-hover:opacity-100 group-focus:opacity-100"
                }`}
                style={{ bottom: `${height}%` }}
              >
                {compact(amount)}
              </span>
              <div
                className={`mx-auto w-full max-w-12 rounded-t-[4px] transition-[filter] group-hover:brightness-110 ${
                  amount > 0 ? "bg-jade" : "bg-transparent"
                }`}
                style={{ height: `${Math.max(height, amount > 0 ? 2 : 0)}%` }}
              />
            </div>
          );
        })}
      </div>
      <div className="mt-2 flex gap-2" aria-hidden>
        {data.map(({ month }) => (
          <span key={month} className={`flex-1 text-center text-xs ${month === current ? "font-semibold text-ink" : "text-ink-soft"}`}>
            {label(month, "short")}
          </span>
        ))}
      </div>
      <table className="sr-only">
        <caption>{caption}</caption>
        <tbody>
          {data.map(({ month, amount }) => (
            <tr key={month}>
              <th scope="row">{label(month, "long")}</th>
              <td>{formatMoney(amount, currency, intl)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </figure>
  );
}
