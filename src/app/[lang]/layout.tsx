import type { Metadata } from "next";
import "@fontsource-variable/schibsted-grotesk";
import "../globals.css";
import { locales } from "@/i18n/dictionaries";
import { getDictionary, getLocale } from "@/i18n/server";

export async function generateStaticParams() {
  return locales.map((lang) => ({ lang }));
}

export async function generateMetadata(): Promise<Metadata> {
  const dict = await getDictionary();
  return {
    title: { default: dict.meta.title, template: `%s · ${dict.meta.title}` },
    description: dict.meta.description,
  };
}

export default async function RootLayout({ children }: LayoutProps<"/[lang]">) {
  return (
    <html lang={await getLocale()}>
      <body className="min-h-dvh bg-paper text-ink">{children}</body>
    </html>
  );
}
