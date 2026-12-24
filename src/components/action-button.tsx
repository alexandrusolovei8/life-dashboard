"use client";

import { useId, useRef, useTransition, type FormEvent, type ReactNode } from "react";
import { unstable_rethrow } from "next/navigation";
import type { ActionResult } from "@/lib/action";
import { Modal } from "./modal";
import { useToast } from "./toast";

/** Runs a button's action, reporting errors and offering Undo when the action allows it. */
function useButtonAction(action: () => Promise<ActionResult>, done?: string) {
  const [pending, startTransition] = useTransition();
  const toast = useToast();
  const run = () =>
    startTransition(async () => {
      let result: ActionResult;
      try {
        result = await action();
      } catch (thrown) {
        unstable_rethrow(thrown);
        result = { error: "save_failed" };
      }
      if (result.error) toast.error(result.error);
      else if (result.undo && done) toast.undoable(done, result.undo);
    });
  return { pending, run };
}

/** A one-tap action, such as delete or archive, followed by a toast with Undo. */
export function ActionButton({
  action,
  done,
  label,
  title,
  className = "btn-quiet",
  children,
}: {
  action: () => Promise<ActionResult>;
  /** Toast text shown next to Undo */
  done?: string;
  label?: string;
  title?: string;
  className?: string;
  children: ReactNode;
}) {
  const { pending, run } = useButtonAction(action, done);
  return (
    <form
      action={action as unknown as () => void}
      onSubmit={(e: FormEvent) => {
        e.preventDefault();
        run();
      }}
    >
      <button type="submit" disabled={pending} aria-busy={pending} aria-label={label} title={title} className={className}>
        {children}
      </button>
    </form>
  );
}

/** For deletions that can't be undone: asks first. */
export function ConfirmButton({
  action,
  label,
  title,
  body,
  confirm,
  cancel,
  alternative,
  className = "btn-quiet",
  children,
}: {
  action: () => Promise<ActionResult>;
  label: string;
  title: string;
  body: string;
  confirm: string;
  cancel: string;
  /** A gentler option offered next to deleting, such as archiving */
  alternative?: { label: string; action: () => Promise<ActionResult>; done: string };
  className?: string;
  children: ReactNode;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const id = useId();
  const main = useButtonAction(action);
  const other = useButtonAction(alternative?.action ?? action, alternative?.done);
  const close = () => dialog.current?.close();

  return (
    <>
      <button
        type="button"
        onClick={() => dialog.current?.showModal()}
        disabled={main.pending}
        aria-label={label}
        title={label}
        className={className}
      >
        {children}
      </button>
      <Modal ref={dialog} labelledBy={id}>
        <h2 id={id} className="text-lg font-semibold tracking-tight">
          {title}
        </h2>
        <p className="mt-2 text-sm text-ink-soft">{body}</p>
        <div className="mt-5 flex flex-wrap items-center justify-end gap-2">
          <button type="button" className="btn-quiet mr-auto" onClick={close}>
            {cancel}
          </button>
          {alternative && (
            <button
              type="button"
              className="btn-quiet border border-rule"
              onClick={() => {
                close();
                other.run();
              }}
            >
              {alternative.label}
            </button>
          )}
          <button
            type="button"
            className="btn bg-cinnabar hover:bg-cinnabar"
            onClick={() => {
              close();
              main.run();
            }}
          >
            {confirm}
          </button>
        </div>
      </Modal>
    </>
  );
}
