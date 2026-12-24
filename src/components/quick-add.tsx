"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { flushSync } from "react-dom";
import { Plus, X } from "lucide-react";
import { createExpense } from "@/app/[lang]/(app)/expenses/actions";
import { createTask } from "@/app/[lang]/(app)/tasks/actions";
import type { Dictionary } from "@/i18n/dictionaries";
import { CURRENCIES, isCurrency } from "@/lib/currency";
import { addDays } from "@/lib/dates";
import { CATEGORIES } from "@/lib/expenses";
import { ActionForm } from "./action-form";
import { CategoryIcon } from "./category-icon";
import { Modal } from "./modal";
import { openQuickAdd, QUICK_ADD_EVENT } from "./nav";
import { SubmitButton } from "./submit-button";
import { useToast } from "./toast";

const CURRENCY_KEY = "quickadd.currency";

function isTyping(target: EventTarget | null) {
  return target instanceof HTMLElement && (target.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName));
}

/** The sidebar button that opens Quick Add on larger screens. */
export function QuickAddButton({ label }: { label: string }) {
  return (
    <button type="button" onClick={openQuickAdd} className="btn justify-between" aria-keyshortcuts="N Control+K Meta+K">
      <span className="flex items-center gap-2">
        <Plus aria-hidden size={18} />
        {label}
      </span>
      <kbd className="rounded border border-on-accent/40 px-1.5 text-xs font-semibold">N</kbd>
    </button>
  );
}

/**
 * Log an expense or a task from anywhere: the phone's + button, N or
 * Cmd/Ctrl+K. The amount comes first, and the last currency is remembered.
 */
export function QuickAdd({
  today,
  lastCurrency,
  t,
  expenses,
  tasks,
}: {
  today: string;
  lastCurrency: string;
  t: Dictionary["quick"];
  expenses: Dictionary["expenses"];
  tasks: Dictionary["tasks"];
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const first = useRef<HTMLInputElement>(null);
  const [open, setOpen] = useState(false);
  const [mode, setMode] = useState<"expense" | "task">("expense");
  const [currency, setCurrency] = useState(lastCurrency);
  const toast = useToast();

  const show = useCallback(() => {
    if (dialog.current?.open) return;
    try {
      const remembered = localStorage.getItem(CURRENCY_KEY);
      setCurrency(remembered && isCurrency(remembered) ? remembered : lastCurrency);
    } catch {
      setCurrency(lastCurrency);
    }
    // Render the form now, so focusing it still counts as the person's tap (iOS opens the keyboard)
    flushSync(() => setOpen(true));
    dialog.current?.showModal();
    first.current?.focus();
  }, [lastCurrency]);

  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      const key = event.key.toLowerCase();
      const combo = key === "k" && (event.metaKey || event.ctrlKey) && !event.altKey;
      const single = key === "n" && !event.metaKey && !event.ctrlKey && !event.altKey && !isTyping(event.target);
      if (!combo && !single) return;
      if (event.repeat || document.querySelector("dialog[open]")) return;
      event.preventDefault();
      show();
    }
    window.addEventListener("keydown", onKey);
    window.addEventListener(QUICK_ADD_EVENT, show);
    return () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener(QUICK_ADD_EVENT, show);
    };
  }, [show]);

  function saved() {
    dialog.current?.close();
    toast.info(t.added);
  }

  function chooseCurrency(value: string) {
    setCurrency(value);
    try {
      localStorage.setItem(CURRENCY_KEY, value);
    } catch {
      // Storage blocked: the last saved expense still sets the default
    }
  }

  const focusFirst = (next: typeof mode) => {
    flushSync(() => setMode(next));
    first.current?.focus();
  };

  return (
    <Modal ref={dialog} labelledBy="quick-add-title" onClose={() => setOpen(false)}>
      {open && (
        <>
          <div className="mb-4 flex items-center justify-between gap-2">
            <h2 id="quick-add-title" className="text-lg font-semibold tracking-tight">
              {t.title}
            </h2>
            <button type="button" onClick={() => dialog.current?.close()} aria-label={t.close} className="btn-quiet">
              <X aria-hidden size={18} />
            </button>
          </div>

          <div role="group" aria-label={t.title} className="mb-4 grid grid-cols-2 gap-1 rounded-lg border border-hairline p-1">
            {(["expense", "task"] as const).map((value) => (
              <button
                key={value}
                type="button"
                aria-pressed={mode === value}
                onClick={() => focusFirst(value)}
                className={`min-h-11 rounded-md text-sm font-semibold ${mode === value ? "bg-ink text-paper" : "text-ink-soft"}`}
              >
                {t[value]}
              </button>
            ))}
          </div>

          {mode === "expense" ? (
            <ActionForm
              action={createExpense}
              onSuccess={saved}
              // With no description, the category's name stands in
              prepare={(data) => {
                if (!String(data.get("description") ?? "").trim()) data.set("description", expenses.categories[String(data.get("category"))]);
              }}
              className="flex flex-col gap-4"
            >
              <div className="flex gap-2">
                <input
                  ref={first}
                  name="amount"
                  inputMode="decimal"
                  pattern="[0-9]+([.,][0-9]{1,2})?"
                  placeholder="0.00"
                  aria-label={expenses.amount}
                  autoComplete="off"
                  enterKeyHint="done"
                  required
                  className="field field-xl num min-w-0 flex-1"
                />
                <select
                  name="currency"
                  value={currency}
                  onChange={(e) => chooseCurrency(e.target.value)}
                  aria-label={expenses.currency}
                  className="field w-24 shrink-0 font-semibold"
                >
                  {CURRENCIES.map((c) => (
                    <option key={c}>{c}</option>
                  ))}
                </select>
              </div>

              <fieldset>
                <legend className="mb-1.5 text-sm font-medium">{expenses.category}</legend>
                <div className="flex flex-wrap gap-2">
                  {CATEGORIES.map((c, i) => (
                    <label key={c} className="cursor-pointer">
                      <input type="radio" name="category" value={c} defaultChecked={i === 0} className="peer sr-only" />
                      <span className="flex min-h-11 items-center gap-1.5 rounded-full border border-rule px-3 text-sm peer-checked:border-ink peer-checked:bg-ink peer-checked:text-paper peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-jade">
                        <CategoryIcon category={c} />
                        {expenses.categories[c]}
                      </span>
                    </label>
                  ))}
                </div>
              </fieldset>

              <div className="grid grid-cols-[1fr_auto] gap-2">
                <input name="description" maxLength={200} placeholder={t.note} aria-label={expenses.description} className="field" />
                <input type="date" name="spent_on" defaultValue={today} max={today} aria-label={expenses.date} className="field w-auto" />
              </div>
              <SubmitButton className="btn min-h-12">{t.addExpense}</SubmitButton>
            </ActionForm>
          ) : (
            <ActionForm action={createTask} onSuccess={saved} className="flex flex-col gap-4">
              <input ref={first} name="title" maxLength={200} required placeholder={tasks.placeholder} aria-label={tasks.titleLabel} className="field min-h-12" />
              <fieldset>
                <legend className="mb-1.5 text-sm font-medium">{tasks.due}</legend>
                <div className="flex flex-wrap gap-2">
                  {[
                    [tasks.today, today],
                    [tasks.tomorrow, addDays(today, 1)],
                    [tasks.nextWeek, addDays(today, 7)],
                    [tasks.clearDate, ""],
                  ].map(([label, value], i) => (
                    <label key={label} className="cursor-pointer">
                      <input type="radio" name="due_date" value={value} defaultChecked={i === 0} className="peer sr-only" />
                      <span className="flex min-h-11 items-center rounded-full border border-rule px-3 text-sm peer-checked:border-ink peer-checked:bg-ink peer-checked:text-paper peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-jade">
                        {label}
                      </span>
                    </label>
                  ))}
                </div>
              </fieldset>
              <input type="hidden" name="priority" value="2" />
              <SubmitButton className="btn min-h-12">{t.addTask}</SubmitButton>
            </ActionForm>
          )}
          <p className="mt-3 hidden text-center text-xs text-ink-soft md:block">{t.shortcutHint}</p>
        </>
      )}
    </Modal>
  );
}
