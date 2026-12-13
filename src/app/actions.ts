"use server";

import { redirect } from "next/navigation";
import { hasLocale } from "@/i18n/dictionaries";
import { createClient } from "@/lib/supabase/server";

export type AuthState = { error?: string; notice?: string } | null;

function localeFrom(formData: FormData) {
  const value = String(formData.get("lang") ?? "");
  return hasLocale(value) ? value : "es";
}

export async function authenticate(_prev: AuthState, formData: FormData): Promise<AuthState> {
  const mode = formData.get("mode") === "signup" ? "signup" : "signin";
  const email = String(formData.get("email") ?? "").trim();
  const password = String(formData.get("password") ?? "");
  const timezone = String(formData.get("timezone") ?? "");
  const locale = localeFrom(formData);

  if (password.length < 8) return { error: "weak_password" };

  const supabase = await createClient();

  if (mode === "signup") {
    const { data, error } = await supabase.auth.signUp({ email, password });
    if (error) {
      if (error.code === "user_already_exists") return { error: "user_exists" };
      if (error.code === "weak_password") return { error: "weak_password" };
      return { error: "generic" };
    }
    // Email confirmation is on: there's no session yet
    if (!data.session) return { notice: "checkEmail" };
  } else {
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    if (error) {
      if (error.code === "invalid_credentials") return { error: "invalid_credentials" };
      if (error.code === "email_not_confirmed") return { error: "email_not_confirmed" };
      return { error: "generic" };
    }
  }

  // Remember the browser's timezone so "today" matches the person's day
  const { data: user } = await supabase.auth.getUser();
  if (user.user && timezone) {
    await supabase
      .from("profiles")
      .update({ timezone })
      .eq("id", user.user.id)
      .eq("timezone", "UTC");
  }

  redirect(`/${locale}`);
}

export async function signOut(formData: FormData) {
  const supabase = await createClient();
  await supabase.auth.signOut();
  redirect(`/${localeFrom(formData)}/login`);
}
