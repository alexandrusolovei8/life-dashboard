/**
 * What Server Actions report back. Errors are codes (the action doesn't know
 * the page's language); the client looks up the message.
 */
export type ErrorCode = "invalid_input" | "invalid_amount" | "invalid_date" | "save_failed" | "delete_failed" | "demo_unavailable";

/** Enough to put back something that was just deleted or archived. */
export type Undo =
  | { kind: "task" | "expense" | "event" | "milestone"; row: Record<string, unknown> }
  | { kind: "habit_archive"; id: string };

export type ActionResult = { error?: ErrorCode; warning?: "approx_rate"; undo?: Undo };
