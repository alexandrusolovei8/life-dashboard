"use server";

import { refresh } from "next/cache";
import type { ActionResult } from "@/lib/action";
import { budgetsFromForm } from "@/lib/budgets";
import { isCurrency, rateToBase, roundMoney } from "@/lib/currency";
import { isValidDay, todayIn } from "@/lib/dates";
import { DEMO_USER_ID } from "@/lib/demo/constants";
import { isCategory, parseAmountInput } from "@/lib/expenses";
import { getRates } from "@/lib/rates";
import { failed, runAction } from "@/lib/run-action";
import { requireUser } from "@/lib/session";

export async function createExpense(formData: FormData): Promise<ActionResult> {
  return runAction(async () => {
    const description = String(formData.get("description") ?? "").trim().slice(0, 200);
    const amount = parseAmountInput(formData.get("amount"));
    const currency = String(formData.get("currency") ?? "").toUpperCase();
    const category = String(formData.get("category") ?? "other");
    const spentOn = String(formData.get("spent_on") ?? "");

    if (amount === null) return { error: "invalid_amount" };
    if (!description || !isCurrency(currency)) return { error: "invalid_input" };
    if (spentOn && !isValidDay(spentOn)) return { error: "invalid_date" };

    const { supabase, baseCurrency, timezone } = await requireUser();
    const { rates, live } = await getRates(baseCurrency);
    const rate = rateToBase(rates, currency);

    const { error } = await supabase.from("expenses").insert({
      description,
      amount: roundMoney(amount),
      currency,
      category: isCategory(category) ? category : "other",
      base_currency: baseCurrency,
      rate_to_base: rate,
      amount_base: roundMoney(amount * rate),
      spent_on: spentOn || todayIn(timezone),
    });
    if (error) return failed(error);
    refresh();
    // Say so when the frozen rate is an approximation
    return live || currency === baseCurrency ? {} : { warning: "approx_rate" };
  });
}

/** Edit an expense. The currency and the rate it was saved with stay the same. */
export async function updateExpense(id: string, formData: FormData): Promise<ActionResult> {
  return runAction(async () => {
    const description = String(formData.get("description") ?? "").trim().slice(0, 200);
    const amount = parseAmountInput(formData.get("amount"));
    const category = String(formData.get("category") ?? "");
    const spentOn = String(formData.get("spent_on") ?? "");

    if (amount === null) return { error: "invalid_amount" };
    if (!description || !isCategory(category)) return { error: "invalid_input" };
    if (!isValidDay(spentOn)) return { error: "invalid_date" };

    const { supabase } = await requireUser();
    const { data: current, error: readError } = await supabase.from("expenses").select("rate_to_base").eq("id", id).maybeSingle();
    if (readError || !current) return { error: "save_failed" };

    const { error } = await supabase
      .from("expenses")
      .update({
        description,
        category,
        spent_on: spentOn,
        amount: roundMoney(amount),
        amount_base: roundMoney(amount * Number(current.rate_to_base)),
      })
      .eq("id", id);
    if (error) return failed(error);
    refresh();
  });
}

export async function deleteExpense(id: string): Promise<ActionResult> {
  return runAction(async () => {
    const { supabase } = await requireUser();
    const { data, error } = await supabase.from("expenses").delete().eq("id", id).select();
    if (error) return failed(error, "delete_failed");
    refresh();
    return data?.[0] ? { undo: { kind: "expense", row: data[0] } } : {};
  }, "delete_failed");
}

export async function setExpenseCategory(id: string, category: string): Promise<ActionResult> {
  return runAction(async () => {
    if (!isCategory(category)) return { error: "invalid_input" };
    const { supabase } = await requireUser();
    const { error } = await supabase.from("expenses").update({ category }).eq("id", id);
    if (error) return failed(error);
    refresh();
  });
}

/** Monthly targets per category, in the main currency. Blank fields remove the budget. */
export async function saveBudgets(formData: FormData): Promise<ActionResult> {
  return runAction(async () => {
    const { supabase, demo, baseCurrency } = await requireUser();
    const budgets = budgetsFromForm(formData, baseCurrency);
    if (!budgets) return { error: "invalid_amount" };

    // Stored with the account (no schema change needed); the demo keeps it with its sample profile
    const { error } = demo
      ? await supabase.from("profiles").update({ budgets } as never).eq("id", DEMO_USER_ID)
      : await supabase.auth.updateUser({ data: { budgets } });
    if (error) return failed(error);
    refresh();
  });
}
