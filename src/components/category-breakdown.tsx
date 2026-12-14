import Link from "next/link";
import { fill } from "@/i18n/dictionaries";
import { formatMoney } from "@/lib/currency";
import type { CategoryTotal } from "@/lib/expenses";
import { CategoryIcon } from "./category-icon";

/**
 * Where the money went: one row per category, largest first. Each row is
 * a link that filters the page to that category. One hue for every bar;
 * the category name and icon carry identity, values are written out.
 */
export function CategoryBreakdown({
  data,
  labels,
  currency,
  intl,
  hrefFor,
  active,
  paymentsLabel,
}: {
  data: CategoryTotal[];
  labels: Record<string, string>;
  currency: string;
  intl: string;
  hrefFor: (category: string | null) => string;
  active?: string;
  paymentsLabel: string;
}) {
  const total = data.reduce((sum, d) => sum + d.amount, 0);
  const max = Math.max(...data.map((d) => d.amount), 0);
  const pct = new Intl.NumberFormat(intl, { style: "percent", maximumFractionDigits: 0 });

  return (
    <ul className="flex flex-col gap-1">
      {data.map(({ category, amount, count }) => {
        const isActive = active === category;
        const dimmed = active && !isActive;
        const share = total ? amount / total : 0;
        return (
          <li key={category}>
            <Link
              href={hrefFor(isActive ? null : category)}
              scroll={false}
              aria-current={isActive ? "true" : undefined}
              className={`group grid grid-cols-[2rem_1fr_auto] items-center gap-x-3 gap-y-1.5 rounded-xl px-2 py-2.5 transition-colors ${
                isActive ? "bg-jade-soft" : "hover:bg-paper"
              } ${dimmed ? "opacity-55 hover:opacity-100" : ""}`}
            >
              <span className="row-span-2 grid size-8 place-items-center rounded-lg bg-paper text-ink group-hover:bg-sheet">
                <CategoryIcon category={category} />
              </span>
              <span className="flex items-baseline gap-2">
                <span className="font-medium">{labels[category] ?? category}</span>
                <span className="text-xs text-ink-soft">{fill(paymentsLabel, { n: count })}</span>
              </span>
              <span className="num text-right font-semibold whitespace-nowrap">
                {formatMoney(amount, currency, intl)}
                <span className="ml-2 inline-block w-10 text-sm font-normal text-ink-soft">{pct.format(share)}</span>
              </span>
              <span className="col-span-2 h-2 rounded-r-[4px]" aria-hidden>
                <span
                  className="block h-full rounded-r-[4px] bg-jade"
                  style={{ width: `${max ? Math.max((amount / max) * 100, 1.5) : 0}%` }}
                />
              </span>
            </Link>
          </li>
        );
      })}
    </ul>
  );
}
