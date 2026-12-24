"use client";

import { createContext, useCallback, useContext, useMemo, useRef, useState, type ReactNode } from "react";
import { X } from "lucide-react";
import { restore } from "@/app/restore-action";
import type { Dictionary } from "@/i18n/dictionaries";
import type { ErrorCode, Undo } from "@/lib/action";

type Toast = { id: number; message: string; tone: "info" | "error"; undo?: Undo };

type ToastApi = {
  /** The message for an action's error code */
  errorText: (code: ErrorCode) => string;
  error: (code: ErrorCode) => void;
  info: (message: string) => void;
  /** A confirmation with an Undo button */
  undoable: (message: string, undo: Undo) => void;
  approximateRate: () => void;
};

const ToastContext = createContext<ToastApi | null>(null);

export function useToast(): ToastApi {
  const api = useContext(ToastContext);
  if (!api) throw new Error("useToast needs a ToastProvider");
  return api;
}

export function ToastProvider({ errors, t, children }: { errors: Dictionary["errors"]; t: Dictionary["feedback"]; children: ReactNode }) {
  const [toasts, setToasts] = useState<Toast[]>([]);
  const nextId = useRef(0);

  const dismiss = useCallback((id: number) => setToasts((current) => current.filter((x) => x.id !== id)), []);

  const show = useCallback(
    (toast: Omit<Toast, "id">) => {
      const id = ++nextId.current;
      // Only the last few, so they never cover the page
      setToasts((current) => [...current.slice(-2), { ...toast, id }]);
      setTimeout(() => dismiss(id), toast.undo || toast.tone === "error" ? 8000 : 4000);
    },
    [dismiss],
  );

  const api = useMemo<ToastApi>(() => {
    const errorText = (code: ErrorCode) => errors[code] ?? errors.save_failed;
    return {
      errorText,
      error: (code) => show({ message: errorText(code), tone: "error" }),
      info: (message) => show({ message, tone: "info" }),
      undoable: (message, undo) => show({ message, tone: "info", undo }),
      approximateRate: () => show({ message: t.approxRate, tone: "info" }),
    };
  }, [errors, t, show]);

  async function undo(toast: Toast) {
    dismiss(toast.id);
    const result = await restore(toast.undo!).catch(() => ({ error: "save_failed" as const }));
    if (result.error) api.error(result.error);
    else api.info(t.restored);
  }

  return (
    <ToastContext.Provider value={api}>
      {children}
      <div
        aria-live="polite"
        className="pointer-events-none fixed inset-x-0 bottom-[calc(5rem+env(safe-area-inset-bottom))] z-50 flex flex-col items-center gap-2 px-4 md:bottom-6"
      >
        {toasts.map((toast) => (
          <div
            key={toast.id}
            role={toast.tone === "error" ? "alert" : "status"}
            className={`pointer-events-auto flex w-full max-w-sm items-center gap-2 rounded-xl border px-4 py-2 text-sm shadow-lg ${
              toast.tone === "error" ? "border-cinnabar bg-cinnabar-soft text-ink" : "border-ink bg-ink text-paper"
            }`}
          >
            <p className="min-w-0 flex-1">{toast.message}</p>
            {toast.undo && (
              <button type="button" onClick={() => undo(toast)} className="min-h-11 px-2 font-bold underline underline-offset-4">
                {t.undo}
              </button>
            )}
            <button type="button" onClick={() => dismiss(toast.id)} aria-label={t.dismiss} className="grid size-11 shrink-0 place-items-center">
              <X aria-hidden size={16} />
            </button>
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  );
}
