import type { Expense } from "./supabase/database.types";

/**
 * One CSV cell. Text starting with = + - @ is prefixed with a quote so a
 * spreadsheet shows it instead of running it as a formula.
 */
function cell(value: string | number | null): string {
  if (value === null) return "";
  let text = String(value);
  if (typeof value === "string" && /^[=+\-@\t\r]/.test(text)) text = `'${text}`;
  return /[",\r\n]/.test(text) ? `"${text.replaceAll('"', '""')}"` : text;
}

/** Expenses as CSV, with a byte-order mark so Excel reads Chinese and accents correctly. */
export function expensesCsv(expenses: Expense[], categories: Record<string, string>): string {
  const header = ["date", "description", "category", "amount", "currency", "amount_base", "base_currency", "rate_to_base", "source"];
  const rows = expenses.map((e) => [
    e.spent_on,
    e.description,
    categories[e.category] ?? e.category,
    Number(e.amount),
    e.currency,
    Number(e.amount_base),
    e.base_currency,
    Number(e.rate_to_base),
    e.source,
  ]);
  return `\uFEFF${[header, ...rows].map((row) => row.map(cell).join(",")).join("\r\n")}\r\n`;
}
