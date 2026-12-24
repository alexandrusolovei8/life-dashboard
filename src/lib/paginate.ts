/** Supabase returns at most this many rows per request (the project's "Max rows" setting). */
export const PAGE_SIZE = 1000;

type Page<T> = PromiseLike<{ data: T[] | null; error: { message: string } | null }>;

/**
 * Reads every row of a query, one `.range()` page at a time, so long
 * histories are never silently cut off at 1,000 rows. The query must have a
 * stable order (end it with a unique column), or rows could repeat or go
 * missing between pages.
 *
 *   fetchAll((from, to) => supabase.from("habit_logs").select("*").order("day").order("habit_id").range(from, to))
 */
export async function fetchAll<T>(page: (from: number, to: number) => Page<T>, pageSize = PAGE_SIZE): Promise<T[]> {
  const rows: T[] = [];
  for (let from = 0; ; from += pageSize) {
    const { data, error } = await page(from, from + pageSize - 1);
    if (error) throw new Error(`Query failed: ${error.message}`);
    rows.push(...(data ?? []));
    if (!data || data.length < pageSize) return rows;
  }
}

/** Unwraps a Supabase result, so a failed read reaches the error boundary instead of looking empty. */
export function must<T>({ data, error }: { data: T; error: { message: string } | null }): T {
  if (error) throw new Error(`Query failed: ${error.message}`);
  return data;
}
