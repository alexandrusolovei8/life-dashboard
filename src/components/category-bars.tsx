import { formatMoney } from "@/lib/currency";

/**
 * Spending by category as horizontal bars: one series, one hue,
 * values labelled directly so nothing depends on color alone.
 */
export function CategoryBars({
  data,
  labels,
  columns,
  currency,
  intl,
  limit,
}: {
  data: { category: string; amount: number }[];
  labels: Record<string, string>;
  columns: { category: string; share: string; amount: string };
  currency: string;
  intl: string;
  limit?: number;
}) {
  const total = data.reduce((sum, d) => sum + d.amount, 0);
  const max = Math.max(...data.map((d) => d.amount), 0);
  const rows = limit ? data.slice(0, limit) : data;
  const pct = new Intl.NumberFormat(intl, { style: "percent", maximumFractionDigits: 0 });

  return (
    <table className="w-full border-separate border-spacing-y-2 text-sm">
      <thead className="sr-only">
        <tr>
          <th scope="col">{columns.category}</th>
          <th scope="col">{columns.share}</th>
          <th scope="col">{columns.amount}</th>
        </tr>
      </thead>
      <tbody>
        {rows.map(({ category, amount }) => {
          const share = total ? amount / total : 0;
          const label = labels[category] ?? category;
          return (
            <tr key={category} className="group" title={`${label}: ${formatMoney(amount, currency, intl)} (${pct.format(share)})`}>
              <th scope="row" className="w-24 pr-3 text-left font-normal text-ink-soft group-hover:text-ink">
                {label}
              </th>
              <td className="w-full">
                <div className="h-2.5 w-full rounded-r-[4px] bg-transparent">
                  <div
                    className="h-full rounded-r-[4px] bg-jade transition-[filter] group-hover:brightness-110"
                    style={{ width: `${max ? Math.max((amount / max) * 100, 1.5) : 0}%` }}
                  />
                </div>
              </td>
              <td className="num pl-3 text-right whitespace-nowrap">
                {formatMoney(amount, currency, intl)}
                <span className="ml-2 inline-block w-9 text-ink-soft">{pct.format(share)}</span>
              </td>
            </tr>
          );
        })}
      </tbody>
    </table>
  );
}
