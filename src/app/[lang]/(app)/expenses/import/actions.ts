"use server";

import { refresh } from "next/cache";
import { rateToBase, roundMoney } from "@/lib/currency";
import { isCategory } from "@/lib/expenses";
import { getRates } from "@/lib/rates";
import { requireUser } from "@/lib/session";

export type ImportRow = {
  source: "alipay" | "wechat";
  externalId: string;
  spentOn: string;
  description: string;
  amount: number;
  category: string;
};

export type ImportOutcome = { ok: true; inserted: number; duplicates: number } | { ok: false };

const MAX_ROWS = 5000;

/**
 * Saves imported Alipay / WeChat payments. Each payment is keyed by its
 * order number, so rows that were imported before are skipped, not repeated.
 */
export async function importExpenses(rows: ImportRow[]): Promise<ImportOutcome> {
  if (!Array.isArray(rows) || rows.length === 0 || rows.length > MAX_ROWS) return { ok: false };

  const valid = rows.filter(
    (r) =>
      (r.source === "alipay" || r.source === "wechat") &&
      typeof r.externalId === "string" &&
      r.externalId.length > 0 &&
      r.externalId.length <= 100 &&
      /^\d{4}-\d{2}-\d{2}$/.test(r.spentOn) &&
      typeof r.description === "string" &&
      Number.isFinite(r.amount) &&
      r.amount > 0 &&
      r.amount < 10_000_000,
  );
  if (valid.length === 0) return { ok: false };

  const { supabase, userId, baseCurrency } = await requireUser();
  const { rates } = await getRates(baseCurrency);
  const rate = rateToBase(rates, "CNY");

  const records = valid.map((r) => ({
    user_id: userId,
    source: r.source,
    external_id: r.externalId,
    description: r.description.trim().slice(0, 200) || "—",
    category: isCategory(r.category) ? r.category : "other",
    amount: roundMoney(r.amount),
    currency: "CNY",
    base_currency: baseCurrency,
    rate_to_base: rate,
    amount_base: roundMoney(r.amount * rate),
    spent_on: r.spentOn,
  }));

  const { data, error } = await supabase
    .from("expenses")
    .upsert(records, { onConflict: "user_id,source,external_id", ignoreDuplicates: true })
    .select("id");

  if (error) return { ok: false };

  refresh();
  const inserted = data?.length ?? 0;
  return { ok: true, inserted, duplicates: records.length - inserted };
}
