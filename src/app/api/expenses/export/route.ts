import { unstable_rethrow } from "next/navigation";
import { NextResponse, type NextRequest } from "next/server";
import { dictionaries, hasLocale } from "@/i18n/dictionaries";
import { expensesCsv } from "@/lib/csv";
import { todayIn } from "@/lib/dates";
import { isCategory, isPeriod, periodRange, searchExpenses } from "@/lib/expenses";
import { fetchAll } from "@/lib/paginate";
import { requireUser } from "@/lib/session";

/**
 * GET /api/expenses/export: the signed-in person's expenses as CSV.
 * With ?period=, ?category= and ?q= it exports what the Expenses page shows;
 * without them, everything.
 */
export async function GET(request: NextRequest) {
  const params = request.nextUrl.searchParams;
  const lang = params.get("lang") ?? "";
  const labels = dictionaries[hasLocale(lang) ? lang : "es"].expenses.categories;

  let session: Awaited<ReturnType<typeof requireUser>>;
  try {
    session = await requireUser();
  } catch (error) {
    unstable_rethrow(error);
    return NextResponse.json({ ok: false }, { status: 401 });
  }
  const { supabase, timezone } = session;

  const today = todayIn(timezone);
  const period = params.get("period");
  const category = params.get("category") ?? "";
  const range = isPeriod(period) ? periodRange(period, today) : null;

  const rows = await fetchAll((from, to) => {
    let query = supabase.from("expenses").select("*");
    if (range) query = query.gte("spent_on", range.from).lte("spent_on", range.to);
    if (isCategory(category)) query = query.eq("category", category);
    return query.order("spent_on", { ascending: false }).order("id").range(from, to);
  });

  return new NextResponse(expensesCsv(searchExpenses(rows, params.get("q") ?? "", labels), labels), {
    headers: {
      "content-type": "text/csv; charset=utf-8",
      "content-disposition": `attachment; filename="expenses-${today}.csv"`,
      "cache-control": "no-store",
    },
  });
}
