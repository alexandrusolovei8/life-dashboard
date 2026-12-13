import { LogOut } from "lucide-react";
import { signOut } from "@/app/actions";
import { LanguageSwitch, Nav } from "@/components/nav";
import { getDictionary, getLocale } from "@/i18n/server";

export default async function AppLayout({ children }: LayoutProps<"/[lang]">) {
  const locale = await getLocale();
  const dict = await getDictionary();

  return (
    <div className="mx-auto flex min-h-dvh max-w-6xl flex-col md:flex-row">
      <aside className="flex flex-col gap-4 border-b border-rule px-4 pt-4 pb-3 md:sticky md:top-0 md:h-dvh md:w-56 md:shrink-0 md:border-r md:border-b-0 md:px-4 md:py-8">
        <p className="px-3 text-lg font-bold tracking-tight">{dict.meta.title}</p>
        <Nav locale={locale} labels={dict.nav} />
        <div className="mt-auto hidden flex-col gap-1 md:flex">
          <LanguageSwitch locale={locale} label={dict.common.switchTo} />
          <form action={signOut}>
            <input type="hidden" name="lang" value={locale} />
            <button type="submit" className="btn-quiet w-full justify-start">
              <LogOut aria-hidden size={16} />
              {dict.common.signOut}
            </button>
          </form>
        </div>
      </aside>

      <main className="min-w-0 flex-1 px-4 py-6 md:px-10 md:py-10">{children}</main>

      <footer className="flex items-center justify-between border-t border-rule px-4 py-3 md:hidden">
        <LanguageSwitch locale={locale} label={dict.common.switchTo} />
        <form action={signOut}>
          <input type="hidden" name="lang" value={locale} />
          <button type="submit" className="btn-quiet">
            <LogOut aria-hidden size={16} />
            {dict.common.signOut}
          </button>
        </form>
      </footer>
    </div>
  );
}
