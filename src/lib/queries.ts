import "server-only";
import type { ISODay } from "./dates";
import { fetchAll } from "./paginate";
import type { getSession } from "./session";

type Supabase = Awaited<ReturnType<typeof getSession>>["supabase"];

/** Every expense between two days, newest first, however many there are. */
export function getExpenses(supabase: Supabase, from: ISODay, to: ISODay) {
  return fetchAll((first, last) =>
    supabase
      .from("expenses")
      .select("*")
      .gte("spent_on", from)
      .lte("spent_on", to)
      .order("spent_on", { ascending: false })
      .order("id")
      .range(first, last),
  );
}

/** The currency of the expense logged most recently: the likely one for the next. */
export async function getLastCurrency(supabase: Supabase, fallback: string) {
  const { data } = await supabase.from("expenses").select("currency").order("created_at", { ascending: false }).limit(1);
  return data?.[0]?.currency ?? fallback;
}
