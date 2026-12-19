"use client";

import { useRef, useTransition, type ReactNode } from "react";
import { Pencil, Trash2 } from "lucide-react";
import { deleteEvent, updateEvent } from "@/app/[lang]/(app)/calendar/actions";
import { fill, type Dictionary } from "@/i18n/dictionaries";
import { EVENT_KINDS } from "@/lib/calendar";
import type { CalendarEvent } from "@/lib/supabase/database.types";

/** Edit or delete a calendar event in a dialog. Opens from its title or the pencil. */
export function EventEditor({
  event,
  t,
  saveLabel,
  children,
}: {
  event: CalendarEvent;
  t: Dictionary["calendar"];
  saveLabel: string;
  children: ReactNode;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [pending, startTransition] = useTransition();
  const open = () => dialog.current?.showModal();
  const close = () => dialog.current?.close();

  return (
    <>
      <button type="button" onClick={open} className="min-w-0 flex-1 text-left">
        {children}
      </button>
      <button
        type="button"
        onClick={open}
        aria-label={fill(t.editEventLabel, { title: event.title })}
        className="btn-quiet opacity-60 group-hover:opacity-100 focus-visible:opacity-100"
      >
        <Pencil aria-hidden size={16} />
      </button>

      <dialog
        ref={dialog}
        aria-labelledby={`event-${event.id}`}
        className="m-auto w-[min(28rem,calc(100vw-2rem))] rounded-2xl border border-rule bg-sheet p-0 text-ink backdrop:bg-ink/40"
        onClick={(e) => {
          if (e.target === dialog.current) close();
        }}
      >
        <form
          className="flex flex-col gap-4 p-5"
          action={(formData) =>
            startTransition(async () => {
              await updateEvent(event.id, formData);
              close();
            })
          }
        >
          <h2 id={`event-${event.id}`} className="text-lg font-semibold tracking-tight">
            {t.editEvent}
          </h2>
          <EventFields t={t} event={event} />
          <div className="mt-1 flex items-center justify-between gap-2">
            <button
              type="button"
              className="btn-quiet text-cinnabar hover:text-cinnabar"
              disabled={pending}
              onClick={() =>
                startTransition(async () => {
                  await deleteEvent(event.id);
                  close();
                })
              }
            >
              <Trash2 aria-hidden size={16} />
              {t.deleteEvent}
            </button>
            <div className="flex gap-2">
              <button type="button" className="btn-quiet" onClick={close}>
                {t.cancel}
              </button>
              <button type="submit" className="btn" disabled={pending} aria-busy={pending}>
                {saveLabel}
              </button>
            </div>
          </div>
        </form>
      </dialog>
    </>
  );
}

/** The fields shared by the "add event" form and the edit dialog. */
export function EventFields({ t, event, date }: { t: Dictionary["calendar"]; event?: CalendarEvent; date?: string }) {
  return (
    <>
      <label className="flex flex-col gap-1.5">
        <span className="text-sm font-medium">{t.eventTitle}</span>
        <input name="title" defaultValue={event?.title} placeholder={t.eventPlaceholder} maxLength={160} required className="field" />
      </label>
      <div className="grid grid-cols-2 gap-3">
        <label className="flex flex-col gap-1.5">
          <span className="text-sm font-medium">{t.kind}</span>
          <select name="kind" defaultValue={event?.kind ?? "exam"} className="field">
            {EVENT_KINDS.map((k) => (
              <option key={k} value={k}>
                {t.kinds[k]}
              </option>
            ))}
          </select>
        </label>
        <label className="flex flex-col gap-1.5">
          <span className="text-sm font-medium">{t.time}</span>
          <input type="time" name="start_time" defaultValue={event?.start_time?.slice(0, 5) ?? ""} className="field" />
        </label>
      </div>
      <label className="flex flex-col gap-1.5">
        <span className="text-sm font-medium">{t.date}</span>
        <input type="date" name="date" defaultValue={event?.date ?? date} required className="field" />
      </label>
      <label className="flex flex-col gap-1.5">
        <span className="text-sm font-medium">{t.notes}</span>
        <textarea name="notes" defaultValue={event?.notes ?? ""} placeholder={t.notesPlaceholder} maxLength={500} rows={2} className="field" />
      </label>
    </>
  );
}
