import "server-only";
import { cache } from "react";
import { redirect } from "next/navigation";
import { getLocale } from "@/i18n/server";
import { readBudgets } from "./budgets";
import { createDemo, isDemo } from "./demo/server";
import { DEMO_USER_ID } from "./demo/constants";
import { createClient } from "./supabase/server";
import { todayIn } from "./dates";

/**
 * The signed-in user, or the demo visitor. The demo client only ever sees
 * sample data, so the demo cookie can't unlock anything real.
 */
async function identify(locale: () => Promise<"es" | "en">) {
  if (await isDemo()) {
    const supabase = await createDemo(await locale());
    const { data: profile } = await supabase.from("profiles").select("*").eq("id", DEMO_USER_ID).maybeSingle();
    const stored = profile as (typeof profile & { budgets?: unknown }) | null;
    return { supabase, demo: true, user: { id: DEMO_USER_ID, email: "" }, profile, budgets: readBudgets(stored?.budgets) };
  }

  const supabase = await createClient();
  const { data } = await supabase.auth.getUser();
  if (!data.user) return null;

  const { data: profile } = await supabase
    .from("profiles")
    .select("base_currency, timezone")
    .eq("id", data.user.id)
    .maybeSingle();

  return {
    supabase,
    demo: false,
    user: { id: data.user.id, email: data.user.email ?? "" },
    profile,
    budgets: readBudgets(data.user.user_metadata?.budgets),
  };
}

/**
 * Data access layer for Server Components: the signed-in user, their
 * settings and "today" in their timezone. Wrapped in React's cache()
 * so every component in one request shares a single lookup.
 */
export const getSession = cache(async () => {
  const identity = await identify(getLocale);
  if (!identity) redirect(`/${await getLocale()}/login`);

  const { supabase, user, profile, budgets, demo } = identity;
  const baseCurrency = profile?.base_currency ?? "EUR";
  const timezone = profile?.timezone ?? "UTC";

  return { supabase, user, demo, budgets, baseCurrency, timezone, today: todayIn(timezone) };
});

/**
 * Same check for Server Actions and Route Handlers, which can't read the
 * locale segment (writes don't depend on the sample data's language).
 */
export async function requireUser() {
  const identity = await identify(async () => "en");
  if (!identity) throw new Error("Not signed in");

  return {
    supabase: identity.supabase,
    userId: identity.user.id,
    demo: identity.demo,
    budgets: identity.budgets,
    baseCurrency: identity.profile?.base_currency ?? "EUR",
    timezone: identity.profile?.timezone ?? "UTC",
  };
}
