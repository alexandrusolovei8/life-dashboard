"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { CalendarDays, Flag, ListChecks, Settings, Stamp, Sun, Wallet } from "lucide-react";

const items = [
  { key: "overview", href: "", Icon: Sun },
  { key: "tasks", href: "/tasks", Icon: ListChecks },
  { key: "calendar", href: "/calendar", Icon: CalendarDays },
  { key: "expenses", href: "/expenses", Icon: Wallet },
  { key: "habits", href: "/habits", Icon: Stamp },
  { key: "goals", href: "/goals", Icon: Flag },
  { key: "settings", href: "/settings", Icon: Settings },
] as const;

type Labels = Record<(typeof items)[number]["key"], string>;

export function Nav({ locale, labels }: { locale: string; labels: Labels }) {
  const pathname = usePathname();

  return (
    <nav aria-label="Main" className="-mx-1 flex gap-1 overflow-x-auto px-1 [scrollbar-width:none] md:mx-0 md:flex-col md:overflow-visible md:px-0 [&::-webkit-scrollbar]:hidden">
      {items.map(({ key, href, Icon }) => {
        const target = `/${locale}${href}`;
        const active = href === "" ? pathname === target : pathname.startsWith(target);
        return (
          <Link
            key={key}
            href={target}
            aria-current={active ? "page" : undefined}
            className={`flex shrink-0 items-center gap-3 rounded-lg px-3 py-2 font-medium transition-colors ${
              active ? "bg-ink text-paper" : "text-ink-soft hover:bg-sheet hover:text-ink"
            }`}
          >
            <Icon aria-hidden size={18} strokeWidth={1.75} />
            {labels[key]}
          </Link>
        );
      })}
    </nav>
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
