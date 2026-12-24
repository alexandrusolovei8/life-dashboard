"use server";

import { refresh } from "next/cache";
import type { ActionResult, Undo } from "@/lib/action";
import { failed, runAction } from "@/lib/run-action";
import { requireUser } from "@/lib/session";

const TABLES = { task: "tasks", expense: "expenses", event: "events", milestone: "milestones" } as const;

const COLUMNS = {
  tasks: ["id", "title", "due_date", "priority", "done", "completed_at", "created_at"],
  expenses: [
    "id", "description", "category", "amount", "currency", "base_currency", "rate_to_base",
    "amount_base", "spent_on", "source", "external_id", "created_at",
  ],
  events: ["id", "title", "kind", "date", "start_time", "notes", "created_at"],
  milestones: ["id", "goal_id", "title", "done", "created_at"],
} as const;

/**
 * Puts back what was just deleted or archived. The row comes from the browser,
 * so only known columns are kept; Row Level Security and the table's
 * constraints still apply, exactly as for a new row.
 */
export async function restore(undo: Undo): Promise<ActionResult> {
  return runAction(async () => {
    const { supabase } = await requireUser();

    if (undo.kind === "habit_archive") {
      const { error } = await supabase.from("habits").update({ archived: false }).eq("id", String(undo.id));
      if (error) return failed(error);
    } else {
      if (!Object.hasOwn(TABLES, undo.kind)) return { error: "invalid_input" };
      const table = TABLES[undo.kind];
      const row = Object.fromEntries(COLUMNS[table].filter((c) => c in undo.row).map((c) => [c, undo.row[c]]));
      const { error } = await supabase.from(table).insert(row as never);
      if (error) return failed(error);
    }
    refresh();
  });
}
