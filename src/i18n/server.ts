import { lang } from "next/root-params";
import { notFound } from "next/navigation";
import { dictionaries, hasLocale, type Locale } from "./dictionaries";

/** The current locale, read from the /[lang] root segment. */
export async function getLocale(): Promise<Locale> {
  const value = await lang();
  if (!value || !hasLocale(value)) notFound();
  return value;
}

export async function getDictionary() {
  return dictionaries[await getLocale()];
}

/** BCP 47 tag used for number and date formatting. */
export function intlLocale(locale: Locale): string {
  return locale === "es" ? "es-ES" : "en-GB";
}
