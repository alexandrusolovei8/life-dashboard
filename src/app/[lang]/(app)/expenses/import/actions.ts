"use server";

import { refresh } from "next/cache";
import { rateToBase, roundMoney } from "@/lib/currency";
import { isValidDay } from "@/lib/dates";
import { isCategory } from "@/lib/expenses";
import { getRates } from "@/lib/rates";
import { requireUser } from "@/lib/session";

type Source = "alipay" | "wechat";

export type ImportRow = {
  source: Source;
  externalId: string;
  spentOn: string;
  description: string;
  amount: number;
  category: string;
};

export type CancelledRef = { source: Source; externalId: string };

export type ImportOutcome =
  | { ok: true; inserted: number; updated: number; removed: number; unchanged: number }
  | { ok: false; demo?: boolean };

const MAX_ROWS = 5000;
const CHUNK = 200;

const isSource = (s: unknown): s is Source => s === "alipay" || s === "wechat";
const validId = (id: unknown): id is string => typeof id === "string" && id.length > 0 && id.length <= 100;

/**
 * Saves imported Alipay / WeChat payments, keyed by each app's order number.
 * The file being imported is the latest word on every order it contains:
 * - new orders are added;
 * - orders imported before whose amount changed (a partial refund since)
 *   get the new amount, keeping the category and description you set;
 * - orders now cancelled or refunded in full are removed.
 */
export async function importExpenses(rows: ImportRow[], cancelled: CancelledRef[] = []): Promise<ImportOutcome> {
  if (!Array.isArray(rows) || !Array.isArray(cancelled) || rows.length + cancelled.length > MAX_ROWS) return { ok: false };

  const valid = rows.filter(
    (r) =>
      isSource(r.source) &&
      validId(r.externalId) &&
      isValidDay(r.spentOn) &&
      typeof r.description === "string" &&
      Number.isFinite(r.amount) &&
      r.amount > 0 &&
      r.amount < 10_000_000,
  );
  const gone = cancelled.filter((c) => isSource(c.source) && validId(c.externalId));
  if (valid.length === 0 && gone.length === 0) return { ok: false };

  const { supabase, userId, baseCurrency, demo } = await requireUser();
  // The demo keeps its changes in cookies, which can't hold a whole bill
  if (demo) return { ok: false, demo: true };

  // What's already stored for these orders
  type Existing = { id: string; source: string; external_id: string; amount: number; rate_to_base: number };
  const existing = new Map<string, Existing>();
  const key = (source: string, id: string) => `${source}:${id}`;
  for (const source of ["alipay", "wechat"] as const) {
    const ids = [...valid, ...gone].filter((r) => r.source === source).map((r) => r.externalId);
    for (let i = 0; i < ids.length; i += CHUNK) {
      const { data, error } = await supabase
        .from("expenses")
        .select("id, source, external_id, amount, rate_to_base")
        .eq("source", source)
        .in("external_id", ids.slice(i, i + CHUNK));
      if (error) return { ok: false };
      for (const row of data ?? []) existing.set(key(row.source!, row.external_id!), row as Existing);
    }
  }

  const { rates } = await getRates(baseCurrency);
  const rate = rateToBase(rates, "CNY");

  const inserts = [];
  const updates: { id: string; amount: number; amount_base: number }[] = [];
  let unchanged = 0;
  const seen = new Set<string>();

  for (const r of valid) {
    const k = key(r.source, r.externalId);
    if (seen.has(k)) continue;
    seen.add(k);
    const amount = roundMoney(r.amount);
    const stored = existing.get(k);
    if (!stored) {
      inserts.push({
        user_id: userId,
        source: r.source,
        external_id: r.externalId,
        description: r.description.trim().slice(0, 200) || "—",
        category: isCategory(r.category) ? r.category : "other",
        amount,
        currency: "CNY",
        base_currency: baseCurrency,
        rate_to_base: rate,
        amount_base: roundMoney(amount * rate),
        spent_on: r.spentOn,
      });
    } else if (Math.abs(Number(stored.amount) - amount) >= 0.005) {
      // Keep the rate it was first saved with, so the history stays stable
      updates.push({ id: stored.id, amount, amount_base: roundMoney(amount * Number(stored.rate_to_base)) });
    } else {
      unchanged++;
    }
  }

  const removals = gone.map((c) => existing.get(key(c.source, c.externalId))?.id).filter((id): id is string => !!id);

  for (let i = 0; i < inserts.length; i += CHUNK) {
    const { error } = await supabase
      .from("expenses")
      .upsert(inserts.slice(i, i + CHUNK), { onConflict: "user_id,source,external_id", ignoreDuplicates: true });
    if (error) return { ok: false };
  }
  for (const u of updates) {
    const { error } = await supabase.from("expenses").update({ amount: u.amount, amount_base: u.amount_base }).eq("id", u.id);
    if (error) return { ok: false };
  }
  for (let i = 0; i < removals.length; i += CHUNK) {
    const { error } = await supabase.from("expenses").delete().in("id", removals.slice(i, i + CHUNK));
    if (error) return { ok: false };
  }

  refresh();
  return { ok: true, inserted: inserts.length, updated: updates.length, removed: removals.length, unchanged };
}
