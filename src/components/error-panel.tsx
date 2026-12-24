"use client";

import { useEffect } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";

// Inline, so an error screen doesn't depend on loading anything else
const TEXT = {
  es: {
    title: "Algo ha fallado",
    body: "No se ha podido cargar esta página. Tus datos siguen a salvo; vuelve a intentarlo en unos segundos.",
    retry: "Reintentar",
    home: "Ir a Hoy",
  },
  en: {
    title: "Something went wrong",
    body: "This page couldn't be loaded. Your data is safe; try again in a few seconds.",
    retry: "Try again",
    home: "Go to Today",
  },
};

export function ErrorPanel({ error, retry }: { error: unknown; retry: () => void }) {
  const lang = useParams().lang === "en" ? "en" : "es";
  const t = TEXT[lang];

  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <div role="alert" className="mx-auto my-12 flex max-w-md flex-col items-center gap-4 px-4 text-center">
      <span className="seal" data-on="true" aria-hidden>
        !
      </span>
      <h1 className="text-2xl font-bold tracking-tight">{t.title}</h1>
      <p className="text-ink-soft">{t.body}</p>
      <div className="flex flex-wrap justify-center gap-3">
        <button type="button" className="btn" onClick={() => retry()}>
          {t.retry}
        </button>
        <Link href={`/${lang}`} className="btn-quiet border border-rule">
          {t.home}
        </Link>
      </div>
    </div>
  );
}
