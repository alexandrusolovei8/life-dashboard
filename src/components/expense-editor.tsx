"use client";

import { useRef } from "react";
import { Pencil } from "lucide-react";
import { updateExpense } from "@/app/[lang]/(app)/expenses/actions";
import { fill, type Dictionary } from "@/i18n/dictionaries";
import { CATEGORIES } from "@/lib/expenses";
import type { Expense } from "@/lib/supabase/database.types";
import { ActionForm } from "./action-form";
import { Modal } from "./modal";
import { SubmitButton } from "./submit-button";

/** Edit an expense's amount, date, description and category in a dialog. */
export function ExpenseEditor({
  expense,
  today,
  t,
  saveLabel,
}: {
  expense: Expense;
  today: string;
  t: Dictionary["expenses"];
  saveLabel: string;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const close = () => dialog.current?.close();
  const id = `expense-${expense.id}`;

  return (
    <>
      <button
        type="button"
        onClick={() => dialog.current?.showModal()}
        aria-label={fill(t.editLabel, { item: expense.description })}
        className="btn-quiet opacity-70 group-hover:opacity-100 focus-visible:opacity-100"
      >
        <Pencil aria-hidden size={16} />
      </button>

      <Modal ref={dialog} labelledBy={id}>
        {/* Remounts when the saved values change, so the fields always show them */}
        <ActionForm
          key={`${expense.amount}|${expense.description}|${expense.category}|${expense.spent_on}`}
          action={updateExpense.bind(null, expense.id)}
          reset={false}
          onSuccess={close}
          className="flex flex-col gap-4"
        >
          <h2 id={id} className="text-lg font-semibold tracking-tight">
            {t.edit}
          </h2>
          <label className="flex flex-col gap-1.5">
            <span className="text-sm font-medium">
              {t.amount} ({expense.currency})
            </span>
            <input
              name="amount"
              defaultValue={Number(expense.amount)}
              inputMode="decimal"
              pattern="[0-9]+([.,][0-9]{1,2})?"
              required
              className="field num"
            />
          </label>
          <label className="flex flex-col gap-1.5">
            <span className="text-sm font-medium">{t.description}</span>
            <input name="description" defaultValue={expense.description} maxLength={200} required className="field" />
          </label>
          <div className="grid grid-cols-2 gap-3">
            <label className="flex flex-col gap-1.5">
              <span className="text-sm font-medium">{t.category}</span>
              <select name="category" defaultValue={expense.category} className="field">
                {CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {t.categories[c]}
                  </option>
                ))}
              </select>
            </label>
            <label className="flex flex-col gap-1.5">
              <span className="text-sm font-medium">{t.date}</span>
              <input type="date" name="spent_on" defaultValue={expense.spent_on} max={today} required className="field" />
            </label>
          </div>
          <div className="mt-1 flex justify-end gap-2">
            <button type="button" className="btn-quiet" onClick={close}>
              {t.cancel}
            </button>
            <SubmitButton>{saveLabel}</SubmitButton>
          </div>
        </ActionForm>
      </Modal>
    </>
  );
}
