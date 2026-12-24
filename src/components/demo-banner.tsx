import { exitDemo } from "@/app/actions";
import { getDictionary, getLocale } from "@/i18n/server";
import { isDemo } from "@/lib/demo/server";

/** A quiet reminder that this is sample data, with the way out. */
export async function DemoBanner() {
  if (!(await isDemo())) return null;
  const [dict, locale] = await Promise.all([getDictionary(), getLocale()]);
  const t = dict.demo;

  return (
    <aside className="mb-6 flex flex-wrap items-center justify-between gap-x-4 rounded-xl border border-dashed border-rule bg-jade-soft px-4 py-1.5 text-sm">
      <p>
        <strong className="font-semibold">{t.mode}</strong> <span className="text-ink-soft">· {t.banner}</span>
      </p>
      <div className="flex items-center gap-1">
        {/* A plain link: following it starts over, so it must never be prefetched */}
        <a href={`/demo?lang=${locale}`} className="btn-quiet underline underline-offset-4">
          {t.reset}
        </a>
        <form action={exitDemo}>
          <input type="hidden" name="lang" value={locale} />
          <button type="submit" className="btn-quiet font-semibold text-ink underline underline-offset-4">
            {t.exit}
          </button>
        </form>
      </div>
    </aside>
  );
}
