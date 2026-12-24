"use server";

import { refresh } from "next/cache";
import type { ActionResult } from "@/lib/action";
import { isEventKind, parseTime } from "@/lib/calendar";
import { isValidDay } from "@/lib/dates";
import { failed, runAction } from "@/lib/run-action";
import { requireUser } from "@/lib/session";

function readEvent(formData: FormData) {
  const title = String(formData.get("title") ?? "").trim().slice(0, 160);
  const date = String(formData.get("date") ?? "");
  const kind = String(formData.get("kind") ?? "event");
  const notes = String(formData.get("notes") ?? "").trim().slice(0, 500);
  if (!title) return { error: "invalid_input" as const };
  if (!isValidDay(date)) return { error: "invalid_date" as const };
  return {
    event: {
      title,
      date,
      kind: isEventKind(kind) ? kind : "event",
      start_time: parseTime(formData.get("start_time")),
      notes: notes || null,
    },
  };
}

export async function createEvent(formData: FormData): Promise<ActionResult> {
  return runAction(async () => {
    const { event, error: invalid } = readEvent(formData);
    if (!event) return { error: invalid };
    const { supabase } = await requireUser();
    const { error } = await supabase.from("events").insert(event);
    if (error) return failed(error);
    refresh();
  });
}

export async function updateEvent(id: string, formData: FormData): Promise<ActionResult> {
  return runAction(async () => {
    const { event, error: invalid } = readEvent(formData);
    if (!event) return { error: invalid };
    const { supabase } = await requireUser();
    const { error } = await supabase.from("events").update(event).eq("id", id);
    if (error) return failed(error);
    refresh();
  });
}

export async function deleteEvent(id: string): Promise<ActionResult> {
  return runAction(async () => {
    const { supabase } = await requireUser();
    const { data, error } = await supabase.from("events").delete().eq("id", id).select();
    if (error) return failed(error, "delete_failed");
    refresh();
    return data?.[0] ? { undo: { kind: "event", row: data[0] } } : {};
  }, "delete_failed");
}
