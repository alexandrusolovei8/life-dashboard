import { Suspense } from "react";
import { LogOut } from "lucide-react";
import { exitDemo, signOut } from "@/app/actions";
import { DemoBanner } from "@/components/demo-banner";
import { LanguageSwitch, Nav, TabBar } from "@/components/nav";
import { QuickAdd, QuickAddButton } from "@/components/quick-add";
import { ThemeToggle } from "@/components/theme";
import { ToastProvider } from "@/components/toast";
import { getDictionary, getLocale } from "@/i18n/server";
import { isDemo } from "@/lib/demo/server";
import { getLastCurrency } from "@/lib/queries";
import { getSession } from "@/lib/session";

export default async function AppLayout({ children }: LayoutProps<"/[lang]">) {
  const locale = await getLocale();
  const dict = await getDictionary();

  const account = (
    <>
      <ThemeToggle t={dict.theme} />
      <LanguageSwitch locale={locale} label={dict.common.switchTo} />
      <Suspense fallback={<span className="min-h-8" />}>
        <SignOut />
      </Suspense>
    </>
  );

  return (
    <ToastProvider errors={dict.errors} t={dict.feedback}>
      <div className="mx-auto flex min-h-dvh max-w-6xl flex-col md:flex-row">
        <aside className="hidden md:sticky md:top-0 md:flex md:h-dvh md:w-56 md:shrink-0 md:flex-col md:gap-4 md:overflow-y-auto md:border-r md:border-hairline md:px-4 md:py-8">
          <p className="px-3 text-lg font-bold tracking-tight">{dict.meta.title}</p>
          <QuickAddButton label={dict.quick.open} />
          <Nav locale={locale} labels={dict.nav} />
          <div className="mt-auto flex flex-col gap-1">{account}</div>
        </aside>

        <main className="min-w-0 flex-1 px-4 pt-5 pb-[calc(6rem+env(safe-area-inset-bottom))] md:px-10 md:py-10">
          <Suspense>
            <DemoBanner />
          </Suspense>
          {children}
        </main>

        <TabBar locale={locale} labels={dict.nav} addLabel={dict.quick.open}>
          {account}
        </TabBar>
        <Suspense>
          <QuickAddData />
        </Suspense>
      </div>
    </ToastProvider>
  );
}

/** "Sign out", or "Exit demo" for someone only looking around. */
async function SignOut() {
  const [demo, locale, dict] = await Promise.all([isDemo(), getLocale(), getDictionary()]);
  return (
    <form action={demo ? exitDemo : signOut}>
      <input type="hidden" name="lang" value={locale} />
      <button type="submit" className="btn-quiet w-full justify-start">
        <LogOut aria-hidden size={16} />
        {demo ? dict.demo.exit : dict.common.signOut}
      </button>
    </form>
  );
}

async function QuickAddData() {
  const [dict, { supabase, today, baseCurrency }] = await Promise.all([getDictionary(), getSession()]);
  const lastCurrency = await getLastCurrency(supabase, baseCurrency);
  return <QuickAdd today={today} lastCurrency={lastCurrency} t={dict.quick} expenses={dict.expenses} tasks={dict.tasks} />;
}
