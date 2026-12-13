import "server-only";
import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import { io } from "next/cache";
import type { Database } from "./database.types";
import { supabaseEnv } from "./env";

/** Supabase client for Server Components and Server Actions, scoped to the signed-in user. */
export async function createClient() {
  const cookieStore = await cookies();
  // The auth client reads the clock to check token expiry: mark this as request-time work
  await io();
  const { url, key } = supabaseEnv();

  return createServerClient<Database>(url, key, {
    cookies: {
      getAll() {
        return cookieStore.getAll();
      },
      setAll(cookiesToSet) {
        try {
          for (const { name, value, options } of cookiesToSet) {
            cookieStore.set(name, value, options);
          }
        } catch {
          // Called from a Server Component: the proxy refreshes the session instead.
        }
      },
    },
  });
}
