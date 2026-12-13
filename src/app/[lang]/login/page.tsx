import type { Metadata } from "next";
import { LanguageSwitch } from "@/components/nav";
import { getDictionary, getLocale } from "@/i18n/server";
import { AuthForm } from "./auth-form";

export async function generateMetadata(): Promise<Metadata> {
  const dict = await getDictionary();
  return { title: dict.auth.signIn };
}

export default async function LoginPage() {
  const locale = await getLocale();
  const dict = await getDictionary();

  // A week of seals, as a quiet preview of the habit tracker
  const preview = [true, true, false, true, true, true, false];

  return (
    <main className="mx-auto grid min-h-dvh max-w-5xl items-center gap-12 px-6 py-12 md:grid-cols-[1.1fr_1fr]">
      <section className="flex flex-col gap-6">
        <p className="text-lg font-bold tracking-tight">{dict.meta.title}</p>
        <p className="max-w-md text-xl leading-snug text-ink-soft">{dict.auth.lead}</p>
        <div className="flex gap-2" aria-hidden>
          {preview.map((on, i) => (
            <span key={i} className="seal" data-on={on}>
              {on ? "✓" : ""}
            </span>
          ))}
        </div>
      </section>

      <section className="rounded-2xl border border-rule bg-sheet p-6 md:p-8">
        <AuthForm locale={locale} t={dict.auth} />
        <div className="mt-6 border-t border-rule pt-4">
          <LanguageSwitch locale={locale} label={dict.common.switchTo} />
        </div>
      </section>
    </main>
  );
}
