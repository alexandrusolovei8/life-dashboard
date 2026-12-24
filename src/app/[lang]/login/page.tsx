import type { Metadata } from "next";
import { Suspense } from "react";
import { Play } from "lucide-react";
import { LanguageSwitch } from "@/components/nav";
import { getDictionary, getLocale } from "@/i18n/server";
import { AuthForm } from "./auth-form";

export async function generateMetadata(): Promise<Metadata> {
  const dict = await getDictionary();
  return { title: dict.auth.signIn };
}

export default async function LoginPage({ searchParams }: PageProps<"/[lang]/login">) {
  const locale = await getLocale();
  const dict = await getDictionary();

  // A week of seals, as a quiet preview of the habit tracker
  const preview = [true, true, false, true, true, true, false];

  return (
    <main className="mx-auto grid min-h-dvh max-w-5xl items-center gap-10 px-6 py-10 md:grid-cols-[1.1fr_1fr] md:gap-12">
      <section className="flex flex-col gap-6">
        <h1 className="text-lg font-bold tracking-tight">{dict.meta.title}</h1>
        <p className="max-w-md text-xl leading-snug text-ink-soft">{dict.auth.lead}</p>
        <div className="flex flex-wrap gap-2" aria-hidden>
          {preview.map((on, i) => (
            <span key={i} className="seal" data-on={on}>
              {on ? "✓" : ""}
            </span>
          ))}
        </div>
        <div className="flex flex-col items-start gap-2">
          {/* A plain link: opening it sets the demo cookie, so it must never be prefetched */}
          <a href={`/demo?lang=${locale}`} className="btn min-h-12 px-6 text-lg">
            <Play aria-hidden size={18} fill="currentColor" />
            {dict.demo.try}
          </a>
          <p className="text-sm text-ink-soft">{dict.demo.tryHint}</p>
        </div>
      </section>

      <section className="rounded-2xl border border-hairline bg-sheet p-6 md:p-8">
        <Suspense>
          <LinkError searchParams={searchParams} />
        </Suspense>
        <AuthForm locale={locale} t={dict.auth} />
        <div className="mt-6 border-t border-hairline pt-4">
          <LanguageSwitch locale={locale} label={dict.common.switchTo} />
        </div>
      </section>
    </main>
  );
}

/** An error carried in the address, e.g. from an expired confirmation link. */
async function LinkError({ searchParams }: { searchParams: PageProps<"/[lang]/login">["searchParams"] }) {
  const [{ error }, dict] = await Promise.all([searchParams, getDictionary()]);
  if (typeof error !== "string") return null;
  // Only known messages: nothing from the address is printed as written
  const errors = dict.auth.errors;
  const message = Object.hasOwn(errors, error) ? errors[error as keyof typeof errors] : errors.generic;

  return (
    <p role="alert" className="mb-4 rounded-lg bg-cinnabar-soft px-3 py-2 text-sm">
      {message}
    </p>
  );
}
