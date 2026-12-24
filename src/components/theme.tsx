"use client";

import { useLayoutEffect, useSyncExternalStore } from "react";
import { Monitor, Moon, Sun } from "lucide-react";
import type { Dictionary } from "@/i18n/dictionaries";

type Theme = "light" | "dark" | "system";

const CHANGE = "themechange";

function stored(): Theme {
  try {
    const value = localStorage.getItem("theme");
    return value === "light" || value === "dark" ? value : "system";
  } catch {
    return "system";
  }
}

function apply(theme: Theme) {
  if (theme === "system") delete document.documentElement.dataset.theme;
  else document.documentElement.dataset.theme = theme;
}

function subscribe(onChange: () => void) {
  window.addEventListener(CHANGE, onChange);
  window.addEventListener("storage", onChange);
  return () => {
    window.removeEventListener(CHANGE, onChange);
    window.removeEventListener("storage", onChange);
  };
}

/** Puts the chosen theme back if React re-renders <html> (changing language does). */
export function ThemeSync() {
  useLayoutEffect(() => apply(stored()), []);
  return null;
}

export function ThemeToggle({ t }: { t: Dictionary["theme"] }) {
  const theme = useSyncExternalStore(subscribe, stored, () => "system" as Theme);

  function choose(next: Theme) {
    try {
      if (next === "system") localStorage.removeItem("theme");
      else localStorage.setItem("theme", next);
    } catch {
      // Private browsing: the choice lasts until the page is reloaded
    }
    apply(next);
    window.dispatchEvent(new Event(CHANGE));
  }

  return (
    <div role="group" aria-label={t.label} className="flex gap-1 rounded-lg border border-hairline p-1">
      {([["light", Sun], ["dark", Moon], ["system", Monitor]] as const).map(([value, Icon]) => (
        <button
          key={value}
          type="button"
          onClick={() => choose(value)}
          aria-pressed={theme === value}
          aria-label={t[value]}
          title={t[value]}
          className={`grid min-h-11 flex-1 place-items-center rounded-md px-3 md:min-h-8 ${
            theme === value ? "bg-ink text-paper" : "text-ink-soft hover:text-ink"
          }`}
        >
          <Icon aria-hidden size={16} />
        </button>
      ))}
    </div>
  );
}
