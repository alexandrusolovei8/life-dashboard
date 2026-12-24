import Link from "next/link";
import { getDictionary, getLocale } from "@/i18n/server";

export default async function NotFound() {
  const [dict, locale] = await Promise.all([getDictionary(), getLocale()]);
  const t = dict.notFound;

  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col items-center justify-center gap-4 px-4 text-center">
      <span className="seal" data-on="true" aria-hidden>
        ?
      </span>
      <h1 className="text-2xl font-bold tracking-tight">{t.title}</h1>
      <p className="text-ink-soft">{t.body}</p>
      <Link href={`/${locale}`} className="btn">
        {t.home}
      </Link>
    </main>
  );
}
