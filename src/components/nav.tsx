"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useRef, type ReactNode } from "react";
import { CalendarDays, Ellipsis, Flag, ListChecks, Plus, Settings, Stamp, Sun, Wallet } from "lucide-react";
import { Modal } from "./modal";

const items = [
  { key: "overview", href: "", Icon: Sun },
  { key: "tasks", href: "/tasks", Icon: ListChecks },
  { key: "calendar", href: "/calendar", Icon: CalendarDays },
  { key: "expenses", href: "/expenses", Icon: Wallet },
  { key: "habits", href: "/habits", Icon: Stamp },
  { key: "goals", href: "/goals", Icon: Flag },
  { key: "settings", href: "/settings", Icon: Settings },
] as const;

type Key = (typeof items)[number]["key"];
type Labels = Record<Key, string> & { more: string };

/** Opens the Quick Add sheet from anywhere. */
export const QUICK_ADD_EVENT = "quickadd:open";
export const openQuickAdd = () => window.dispatchEvent(new Event(QUICK_ADD_EVENT));

function useIsActive(locale: string) {
  const pathname = usePathname();
  return (href: string) => {
    const target = `/${locale}${href}`;
    return href === "" ? pathname === target : pathname === target || pathname.startsWith(`${target}/`);
  };
}

/** The sidebar on larger screens. */
export function Nav({ locale, labels }: { locale: string; labels: Labels }) {
  const isActive = useIsActive(locale);

  return (
    <nav aria-label="Main" className="flex flex-col gap-1">
      {items.map(({ key, href, Icon }) => (
        <Link
          key={key}
          href={`/${locale}${href}`}
          aria-current={isActive(href) ? "page" : undefined}
          className={`flex items-center gap-3 rounded-lg px-3 py-2 font-medium transition-colors ${
            isActive(href) ? "bg-ink text-paper" : "text-ink-soft hover:bg-sheet hover:text-ink"
          }`}
        >
          <Icon aria-hidden size={18} strokeWidth={1.75} />
          {labels[key]}
        </Link>
      ))}
    </nav>
  );
}

const MORE = ["tasks", "calendar", "goals", "settings"] as const;

/** The phone's bottom bar: Today, Expenses, Quick Add, Habits and everything else. */
export function TabBar({ locale, labels, addLabel, children }: { locale: string; labels: Labels; addLabel: string; children: ReactNode }) {
  const isActive = useIsActive(locale);
  const sheet = useRef<HTMLDialogElement>(null);
  const byKey = Object.fromEntries(items.map((i) => [i.key, i])) as Record<Key, (typeof items)[number]>;
  const moreActive = MORE.some((key) => isActive(byKey[key].href));
  const tab = (active: boolean) =>
    `flex min-h-14 w-full flex-col items-center justify-center gap-0.5 text-[0.6875rem] font-medium ${
      active ? "text-jade" : "text-ink-soft"
    }`;

  const link = (key: "overview" | "expenses" | "habits") => {
    const { href, Icon } = byKey[key];
    return (
      <Link href={`/${locale}${href}`} aria-current={isActive(href) ? "page" : undefined} className={tab(isActive(href))}>
        <Icon aria-hidden size={22} strokeWidth={isActive(href) ? 2.25 : 1.75} />
        {labels[key]}
      </Link>
    );
  };

  return (
    <>
      <nav
        aria-label="Main"
        className="fixed inset-x-0 bottom-0 z-40 grid grid-cols-5 items-end border-t border-hairline bg-sheet pb-[env(safe-area-inset-bottom)] md:hidden"
      >
        {link("overview")}
        {link("expenses")}
        <div className="flex justify-center">
          <button
            type="button"
            onClick={openQuickAdd}
            aria-label={addLabel}
            className="mb-2 grid size-14 -translate-y-2 place-items-center rounded-full bg-jade text-on-accent shadow-lg"
          >
            <Plus aria-hidden size={28} />
          </button>
        </div>
        {link("habits")}
        <button type="button" onClick={() => sheet.current?.showModal()} aria-haspopup="dialog" className={tab(moreActive)}>
          <Ellipsis aria-hidden size={22} strokeWidth={moreActive ? 2.25 : 1.75} />
          {labels.more}
        </button>
      </nav>

      <Modal ref={sheet} labelledBy="more-title">
        <h2 id="more-title" className="mb-3 text-lg font-semibold tracking-tight">
          {labels.more}
        </h2>
        <ul className="mb-4 grid grid-cols-2 gap-2">
          {MORE.map((key) => {
            const { href, Icon } = byKey[key];
            return (
              <li key={key}>
                <Link
                  href={`/${locale}${href}`}
                  onClick={() => sheet.current?.close()}
                  aria-current={isActive(href) ? "page" : undefined}
                  className={`flex min-h-14 items-center gap-3 rounded-xl border px-4 font-medium ${
                    isActive(href) ? "border-ink bg-ink text-paper" : "border-hairline"
                  }`}
                >
                  <Icon aria-hidden size={20} strokeWidth={1.75} />
                  {labels[key]}
                </Link>
              </li>
            );
          })}
        </ul>
        <div className="flex flex-col gap-2 border-t border-hairline pt-4">{children}</div>
      </Modal>
    </>
  );
}

export function LanguageSwitch({ locale, label }: { locale: string; label: string }) {
  const pathname = usePathname();
  const other = locale === "es" ? "en" : "es";
  const target = pathname.replace(new RegExp(`^/${locale}(?=/|$)`), `/${other}`);

  return (
    <Link href={target} hrefLang={other} className="btn-quiet justify-start">
      {label}
    </Link>
  );
}
