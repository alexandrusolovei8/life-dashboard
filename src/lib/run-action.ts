import "server-only";
import { unstable_rethrow } from "next/navigation";
import type { ActionResult, ErrorCode } from "./action";

/**
 * Runs a Server Action's body so that unexpected failures (network, expired
 * session) come back as an error the form can show, instead of crashing the
 * page and losing what was typed.
 */
export async function runAction(body: () => Promise<ActionResult | void>, onThrow: ErrorCode = "save_failed"): Promise<ActionResult> {
  try {
    return (await body()) ?? {};
  } catch (error) {
    unstable_rethrow(error);
    console.error(error);
    return { error: onThrow };
  }
}

/** Turns a Supabase write error into an action result, logging the detail on the server. */
export function failed(error: { message: string }, code: ErrorCode = "save_failed"): ActionResult {
  console.error("Supabase write failed:", error.message);
  return { error: code };
}
