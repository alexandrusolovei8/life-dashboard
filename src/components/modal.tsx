"use client";

import type { ReactNode, Ref } from "react";

/** A dialog: a bottom sheet on phones, centred on larger screens. Tapping outside closes it. */
export function Modal({
  ref,
  labelledBy,
  onClose,
  children,
}: {
  ref: Ref<HTMLDialogElement>;
  labelledBy: string;
  onClose?: () => void;
  children: ReactNode;
}) {
  return (
    <dialog
      ref={ref}
      aria-labelledby={labelledBy}
      onClose={onClose}
      onClick={(e) => {
        // Clicking the backdrop closes the dialog
        if (e.target === e.currentTarget) e.currentTarget.close();
      }}
      className="mx-0 mt-auto mb-0 max-h-[90dvh] w-full max-w-none overflow-y-auto rounded-t-2xl border border-hairline bg-sheet p-0 text-left text-ink backdrop:bg-black/50 sm:m-auto sm:w-[28rem] sm:rounded-2xl"
    >
      <div className="p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))]">{children}</div>
    </dialog>
  );
}
