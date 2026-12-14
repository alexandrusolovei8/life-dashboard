"use client";

import { useTransition } from "react";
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
  return (
    <select
      defaultValue={category}
      aria-label={label}
      aria-busy={pending}
      disabled={pending}
      onChange={(e) => {
        const next = e.target.value;
        startTransition(() => setExpenseCategory(id, next));
      }}
      className="-ml-1 cursor-pointer rounded-md border border-transparent bg-transparent px-1 py-0.5 text-xs text-ink-soft hover:border-rule hover:text-ink"
    >
      {CATEGORIES.map((c) => (
        <option key={c} value={c}>
          {labels[c]}
        </option>
      ))}
    </select>
  );
}
