"use server";

import { refresh } from "next/cache";
import { isEventKind, parseTime } from "@/lib/calendar";
import { requireUser } from "@/lib/session";

function readEvent(formData: FormData) {
  const title = String(formData.get("title") ?? "").trim().slice(0, 160);
  const date = String(formData.get("date") ?? "");
  const kind = String(formData.get("kind") ?? "event");
  const notes = String(formData.get("notes") ?? "").trim().slice(0, 500);
  if (!title || !/^\d{4}-\d{2}-\d{2}$/.test(date)) return null;
  return {
    title,
    date,
    kind: isEventKind(kind) ? kind : "event",
    start_time: parseTime(formData.get("start_time")),
    notes: notes || null,
  };
}

export async function createEvent(formData: FormData) {
  const event = readEvent(formData);
  if (!event) return;
  const { supabase } = await requireUser();
  await supabase.from("events").insert(event);
  refresh();
}

export async function updateEvent(id: string, formData: FormData) {
  const event = readEvent(formData);
  if (!event) return;
  const { supabase } = await requireUser();
  await supabase.from("events").update(event).eq("id", id);
  refresh();
}

export async function deleteEvent(id: string) {
  const { supabase } = await requireUser();
  await supabase.from("events").delete().eq("id", id);
  refresh();
}
