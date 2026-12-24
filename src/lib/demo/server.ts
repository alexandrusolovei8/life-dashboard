import "server-only";
import { cookies } from "next/headers";
import { io } from "next/cache";
import type { SupabaseClient } from "@supabase/supabase-js";
import { todayIn } from "../dates";
import type { Database } from "../supabase/database.types";
import { DEMO_COOKIE, DEMO_OPS_COOKIES, DEMO_TIMEZONE } from "./constants";
import { demoData } from "./seed";
import { createDemoClient, decodeOps, encodeOps, type Op } from "./store";

export async function isDemo(): Promise<boolean> {
  return (await cookies()).get(DEMO_COOKIE)?.value === "1";
}

/**
 * A stand-in for the Supabase client that reads the sample data and keeps the
 * visitor's changes in cookies. It can only save from a Server Action or a
 * Route Handler, the only places where this app writes.
 */
export async function createDemo(locale: "es" | "en" = "en") {
  const cookieStore = await cookies();
  await io(); // Sample dates depend on the clock: this is request-time work
  const base = demoData(todayIn(DEMO_TIMEZONE), locale);

  const storage = {
    load: (): Op[] => decodeOps(DEMO_OPS_COOKIES.map((name) => cookieStore.get(name)?.value ?? "")),
    save: (ops: Op[]) => {
      encodeOps(ops, DEMO_OPS_COOKIES.length).forEach((value, i) => {
        const name = DEMO_OPS_COOKIES[i];
        if (value) cookieStore.set(name, value, { path: "/", sameSite: "lax", httpOnly: true, maxAge: 60 * 60 * 24 * 7 });
        else if (cookieStore.get(name)) cookieStore.delete(name);
      });
    },
  };

  return createDemoClient(base, storage) as unknown as SupabaseClient<Database>;
}
