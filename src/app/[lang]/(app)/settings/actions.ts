"use server";

import { refresh } from "next/cache";
import { isCurrency } from "@/lib/currency";
import { requireUser } from "@/lib/session";

export async function updateSettings(_prev: { saved: boolean }, formData: FormData) {
  const baseCurrency = String(formData.get("base_currency") ?? "");
  const timezone = String(formData.get("timezone") ?? "");

  const validTimezone = Intl.supportedValuesOf("timeZone").includes(timezone) || timezone === "UTC";
  if (!isCurrency(baseCurrency) || !validTimezone) return { saved: false };

  const { supabase, userId } = await requireUser();
  const { error } = await supabase.from("profiles").update({ base_currency: baseCurrency, timezone }).eq("id", userId);
  refresh();
  return { saved: !error };
}
