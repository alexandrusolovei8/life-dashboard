"use server";

import { refresh } from "next/cache";
import { isCurrency, rateToBase, roundMoney } from "@/lib/currency";
import { isCategory } from "@/lib/expenses";
import { getRates } from "@/lib/rates";
import { requireUser } from "@/lib/session";
import { todayIn } from "@/lib/dates";

export async function createExpense(formData: FormData) {
  const description = String(formData.get("description") ?? "").trim().slice(0, 200);
  // Accept "12,50" as well as "12.50"
  const amount = Number(String(formData.get("amount") ?? "").replace(",", "."));
  const currency = String(formData.get("currency") ?? "").toUpperCase();
  const category = String(formData.get("category") ?? "other");
  const spentOn = String(formData.get("spent_on") ?? "");

  if (!description || !Number.isFinite(amount) || amount <= 0 || !isCurrency(currency)) return;

  const { supabase, baseCurrency, timezone } = await requireUser();
  const { rates } = await getRates(baseCurrency);
  const rate = rateToBase(rates, currency);

  await supabase.from("expenses").insert({
    description,
    amount: roundMoney(amount),
    currency,
    category: isCategory(category) ? category : "other",
    base_currency: baseCurrency,
    rate_to_base: rate,
    amount_base: roundMoney(amount * rate),
    spent_on: /^\d{4}-\d{2}-\d{2}$/.test(spentOn) ? spentOn : todayIn(timezone),
  });
  refresh();
}

export async function deleteExpense(id: string) {
  const { supabase } = await requireUser();
  await supabase.from("expenses").delete().eq("id", id);
  refresh();
}

export async function setExpenseCategory(id: string, category: string) {
  if (!isCategory(category)) return;
  const { supabase } = await requireUser();
  await supabase.from("expenses").update({ category }).eq("id", id);
  refresh();
}
