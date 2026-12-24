"use server";

import { refresh } from "next/cache";
import type { ActionResult } from "@/lib/action";
import { isCurrency } from "@/lib/currency";
import { failed, runAction } from "@/lib/run-action";
import { requireUser } from "@/lib/session";

export async function updateSettings(formData: FormData): Promise<ActionResult> {
  return runAction(async () => {
    const baseCurrency = String(formData.get("base_currency") ?? "");
    const timezone = String(formData.get("timezone") ?? "");

    const validTimezone = Intl.supportedValuesOf("timeZone").includes(timezone) || timezone === "UTC";
    if (!isCurrency(baseCurrency) || !validTimezone) return { error: "invalid_input" };

    const { supabase, userId } = await requireUser();
    const { error } = await supabase.from("profiles").update({ base_currency: baseCurrency, timezone }).eq("id", userId);
    if (error) return failed(error);
    refresh();
  });
}
