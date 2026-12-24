import { formatMoney } from "@/lib/currency";
import { formatDay } from "@/lib/dates";
import { ColumnsChart } from "./columns-chart";

/** Spending per month as columns, with every label formatted here on the server. */
export function MonthlyColumns({
  data,
  currency,
  intl,
  caption,
  hint,
}: {
  data: { month: string; amount: number }[];
  currency: string;
  intl: string;
  caption: string;
  hint: string;
}) {
  const compact = new Intl.NumberFormat(intl, { style: "currency", currency, notation: "compact", maximumFractionDigits: 1 });
  const columns = data.map(({ month, amount }) => ({
    month,
    amount,
    short: formatDay(`${month}-01`, intl, { month: "short" }),
    long: formatDay(`${month}-01`, intl, { month: "long", year: "numeric" }),
    value: formatMoney(amount, currency, intl),
    compact: compact.format(amount),
  }));

  return <ColumnsChart data={columns} caption={caption} hint={hint} />;
}
