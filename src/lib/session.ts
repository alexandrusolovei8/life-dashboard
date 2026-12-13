import "server-only";
import { cache } from "react";
import { redirect } from "next/navigation";
import { getLocale } from "@/i18n/server";
import { createClient } from "./supabase/server";
import { todayIn } from "./dates";

/**
 * Data access layer for Server Components: the signed-in user, their
 * settings and "today" in their timezone. Wrapped in React's cache()
 * so every component in one request shares a single lookup.
 */
export const getSession = cache(async () => {
  const supabase = await createClient();
  const { data } = await supabase.auth.getUser();
  if (!data.user) redirect(`/${await getLocale()}/login`);

  const { data: profile } = await supabase
    .from("profiles")
    .select("base_currency, timezone")
    .eq("id", data.user.id)
    .maybeSingle();

  const baseCurrency = profile?.base_currency ?? "EUR";
  const timezone = profile?.timezone ?? "UTC";

  return {
    supabase,
    user: { id: data.user.id, email: data.user.email ?? "" },
    baseCurrency,
    timezone,
    today: todayIn(timezone),
  };
});

/** Same check for Server Actions, which can't read the locale segment. */
export async function requireUser() {
  const supabase = await createClient();
  const { data } = await supabase.auth.getUser();
  if (!data.user) throw new Error("Not signed in");

  const { data: profile } = await supabase
    .from("profiles")
    .select("base_currency, timezone")
    .eq("id", data.user.id)
    .maybeSingle();

  return {
    supabase,
    userId: data.user.id,
    baseCurrency: profile?.base_currency ?? "EUR",
    timezone: profile?.timezone ?? "UTC",
  };
}
