import type { Metadata, Viewport } from "next";
import "@fontsource-variable/schibsted-grotesk";
import "../globals.css";
import { ThemeSync } from "@/components/theme";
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
    // Opens full screen, without Safari's bars, when added to the iPhone home screen
    appleWebApp: { capable: true, title: "Panel", statusBarStyle: "default" },
  };
}

export const viewport: Viewport = {
  // Lets the bottom bar sit correctly above the iPhone's home indicator
  viewportFit: "cover",
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#edf1ef" },
    { media: "(prefers-color-scheme: dark)", color: "#121715" },
  ],
};

/** Applies a saved Light or Dark choice before the first paint. */
const THEME_SCRIPT = `try{var t=localStorage.getItem("theme");if(t==="light"||t==="dark")document.documentElement.dataset.theme=t}catch(e){}`;

export default async function RootLayout({ children }: LayoutProps<"/[lang]">) {
  return (
    <html lang={await getLocale()} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_SCRIPT }} />
      </head>
      <body className="min-h-dvh bg-paper text-ink">
        <ThemeSync />
        {children}
      </body>
    </html>
  );
}
