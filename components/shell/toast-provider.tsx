"use client";

import { AnimatePresence, motion } from "motion/react";
import { createContext, useCallback, useContext, useMemo, useState } from "react";
import { Icon } from "@/components/icons/icon";
import { cx } from "@/utils/cx";

type Toast = { id: number; message: string; error: boolean };
type ToastApi = { show: (message: string, opts?: { error?: boolean }) => void };
const ToastContext = createContext<ToastApi | null>(null);

const VISIBLE_MS = 2600;
let nextId = 1;

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [toasts, setToasts] = useState<Toast[]>([]);

  const show = useCallback((message: string, opts?: { error?: boolean }) => {
    const id = nextId++;
    setToasts((t) => [...t, { id, message, error: !!opts?.error }]);
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), VISIBLE_MS);
  }, []);

  const api = useMemo(() => ({ show }), [show]);
  return (
    <ToastContext.Provider value={api}>
      {children}
      <div
        className="pointer-events-none fixed right-5 bottom-5 z-90 flex flex-col items-end gap-2 phone:right-4 phone:bottom-24"
        aria-live="polite"
      >
        <AnimatePresence>
          {toasts.map((t) => (
            <motion.div
              key={t.id}
              layout
              className="pointer-events-auto flex max-w-90 min-w-60 items-center gap-2.5 rounded-[14px] border border-bd bg-s2 px-3.5 py-3 text-sm text-t1 shadow-pop"
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 6 }}
              transition={{ duration: 0.2 }}
            >
              <Icon
                name={t.error ? "alert" : "check"}
                size={18}
                className={cx(t.error ? "text-neg" : "text-pos")}
              />
              <span>{t.message}</span>
            </motion.div>
          ))}
        </AnimatePresence>
      </div>
    </ToastContext.Provider>
  );
}

export function useToast(): ToastApi {
  const ctx = useContext(ToastContext);
  if (!ctx) throw new Error("useToast must be used inside <ToastProvider>");
  return ctx;
}
