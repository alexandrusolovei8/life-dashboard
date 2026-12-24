"use client";

import { useOptimistic, useTransition } from "react";
import { useToast } from "@/components/toast";
import { CATEGORIES } from "@/lib/expenses";
import { setExpenseCategory } from "./actions";

/** Change an expense's category right from the list; saves on change. */
export function CategorySelect({
  id,
  category,
  labels,
  label,
}: {
  id: string;
  category: string;
  labels: Record<string, string>;
  label: string;
}) {
  const [pending, startTransition] = useTransition();
  // Shows the choice while saving, and the stored one if saving fails
  const [shown, setShown] = useOptimistic(category);
  const toast = useToast();

  return (
    <select
      value={shown}
      aria-label={label}
      aria-busy={pending}
      disabled={pending}
      onChange={(e) => {
        const next = e.target.value;
        startTransition(async () => {
          setShown(next);
          const result = await setExpenseCategory(id, next).catch(() => ({ error: "save_failed" as const }));
          if (result.error) toast.error(result.error);
        });
      }}
      className="-ml-1 min-h-8 cursor-pointer rounded-md border border-transparent bg-transparent px-1 py-0.5 text-xs text-ink-soft hover:border-rule hover:text-ink"
    >
      {CATEGORIES.map((c) => (
        <option key={c} value={c}>
          {labels[c]}
        </option>
      ))}
    </select>
  );
}
