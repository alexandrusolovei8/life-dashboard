"use client";

import { useActionState, useState } from "react";
import { authenticate, type AuthState } from "@/app/actions";
import type { Dictionary } from "@/i18n/dictionaries";

export function AuthForm({ locale, t }: { locale: string; t: Dictionary["auth"] }) {
  const [mode, setMode] = useState<"signin" | "signup">("signin");
  const [state, action, pending] = useActionState<AuthState, FormData>(authenticate, null);

  // Send the browser's timezone so "today" matches the person's own day
  const submit = (formData: FormData) => {
    formData.set("timezone", Intl.DateTimeFormat().resolvedOptions().timeZone);
    action(formData);
  };

  const errorText = state?.error ? t.errors[state.error as keyof typeof t.errors] ?? t.errors.generic : null;

  return (
    <form action={submit} className="flex flex-col gap-4">
      <h2 className="text-2xl font-bold tracking-tight">{mode === "signin" ? t.signInTitle : t.signUpTitle}</h2>

      <input type="hidden" name="mode" value={mode} />
      <input type="hidden" name="lang" value={locale} />

      <label className="flex flex-col gap-1.5">
        <span className="text-sm font-medium">{t.email}</span>
        <input className="field" type="email" name="email" autoComplete="email" required />
      </label>

      <label className="flex flex-col gap-1.5">
        <span className="text-sm font-medium">{t.password}</span>
        <input
          className="field"
          type="password"
          name="password"
          minLength={8}
          autoComplete={mode === "signin" ? "current-password" : "new-password"}
          aria-describedby="password-hint"
          required
        />
        <span id="password-hint" className="text-xs text-ink-soft">
          {t.passwordHint}
        </span>
      </label>

      <div aria-live="polite">
        {errorText && <p className="rounded-lg bg-cinnabar-soft px-3 py-2 text-sm text-ink">{errorText}</p>}
        {state?.notice && <p className="rounded-lg bg-jade-soft px-3 py-2 text-sm text-ink">{t.checkEmail}</p>}
      </div>

      <button type="submit" className="btn" disabled={pending} aria-busy={pending}>
        {mode === "signin" ? t.signIn : t.signUp}
      </button>

      <button
        type="button"
        className="btn-quiet self-start px-0 underline underline-offset-4"
        onClick={() => setMode(mode === "signin" ? "signup" : "signin")}
      >
        {mode === "signin" ? t.toSignUp : t.toSignIn}
      </button>
    </form>
  );
}
