"use client";

import { AnimatePresence, motion } from "motion/react";
import { createContext, useContext, useId, useState, type ReactNode } from "react";
import { Icon } from "@/components/icons/icon";
import { Button, IconButton } from "@/components/ui/button";
import { usePhone } from "@/lib/hooks/use-phone";

const DismissContext = createContext<() => void>(() => {});

/** Closes the nearest modal with its exit animation. */
export const useDismiss = () => useContext(DismissContext);

/**
 * Centered dialog on the native `<dialog>` element: focus trap, Escape and the backdrop come from the browser.
 * `locked` blocks closing while a wallet prompt is pending. `onClose` runs once the exit animation has finished.
 */
export function Modal({
  onClose,
  locked,
  labelledBy,
  wide,
  children,
}: {
  onClose: () => void;
  locked?: boolean;
  labelledBy?: string;
  wide?: boolean;
  children: ReactNode;
}) {
  const phone = usePhone();
  const [open, setOpen] = useState(true);
  const dismiss = () => {
    if (!locked) setOpen(false);
  };

  return (
    <AnimatePresence onExitComplete={onClose}>
      {open && (
        <motion.dialog
          ref={(el) => {
            if (el && !el.open) el.showModal();
          }}
          aria-labelledby={labelledBy}
          onCancel={(e) => {
            e.preventDefault();
            dismiss();
          }}
          onClick={(e) => e.target === e.currentTarget && dismiss()}
          className="fixed inset-0 m-0 size-full max-h-none max-w-none items-center justify-center bg-transparent p-4 text-t1 backdrop:bg-scrim open:flex phone:items-end phone:p-0"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.18 }}
        >
          <motion.div
            className={`max-h-[min(86vh,760px)] w-full ${wide ? "max-w-125" : "max-w-110"} overflow-auto rounded-3xl border border-bd bg-s1 p-5 phone:max-h-[90dvh] phone:max-w-none phone:rounded-b-none phone:border-x-0 phone:border-b-0 phone:pb-[max(32px,env(safe-area-inset-bottom))]`}
            initial={phone ? { y: "100%" } : { y: 16, scale: 0.96 }}
            animate={phone ? { y: 0 } : { y: 0, scale: 1 }}
            exit={phone ? { y: "100%" } : { y: 10, scale: 0.98 }}
            transition={
              phone
                ? { duration: 0.34, ease: [0.16, 1, 0.3, 1] }
                : { type: "spring", stiffness: 420, damping: 30 }
            }
          >
            <DismissContext.Provider value={() => setOpen(false)}>{children}</DismissContext.Provider>
          </motion.div>
        </motion.dialog>
      )}
    </AnimatePresence>
  );
}

/** A modal with a titled header and a close button (hidden while locked). */
export function TitledModal({
  title,
  onClose,
  locked,
  children,
}: {
  title: string;
  onClose: () => void;
  locked?: boolean;
  children: ReactNode;
}) {
  const id = useId();
  return (
    <Modal onClose={onClose} locked={locked} labelledBy={id}>
      <div className="mb-3.5 flex items-center justify-between gap-3">
        <h2 id={id} className="text-lg font-semibold tracking-tight">
          {title}
        </h2>
        {!locked && <CloseButton />}
      </div>
      {children}
    </Modal>
  );
}

function CloseButton() {
  const dismiss = useDismiss();
  return (
    <IconButton label="Close" onClick={dismiss}>
      <Icon name="close" />
    </IconButton>
  );
}

/** Spinner state shown while a wallet prompt or network step is pending. */
export function WaitState({ title, hint }: { title: string; hint?: string }) {
  return (
    <div className="flex flex-col items-center gap-3 pt-6 pb-2 phone:min-h-72 phone:justify-center phone:pt-0 phone:pb-6 text-center">
      <div className="size-14 animate-spin rounded-full border-[3px] border-s2 border-t-ac" />
      <b>{title}</b>
      {hint && <p className="text-t2">{hint}</p>}
    </div>
  );
}

/** Round tick that pops in, shared by the success state and the result screen. */
export function SuccessTick({ size = 56 }: { size?: number }) {
  return (
    <motion.div
      className="flex items-center justify-center rounded-full bg-[color-mix(in_srgb,var(--pos)_16%,transparent)] text-pos"
      style={{ width: size, height: size }}
      initial={{ scale: 0.5, opacity: 0 }}
      animate={{ scale: 1, opacity: 1 }}
      transition={{ type: "spring", stiffness: 380, damping: 18 }}
    >
      <Icon name="tick" size={28} />
    </motion.div>
  );
}

/** Success state with one action that closes the modal. */
export function DoneState({ title, hint, action }: { title: string; hint?: string; action: string }) {
  const dismiss = useDismiss();
  return (
    <>
      <div className="flex flex-col items-center gap-3 pt-6 pb-2 text-center">
        <SuccessTick />
        <b className="text-lg">{title}</b>
        {hint && <p className="text-t2">{hint}</p>}
      </div>
      <Button variant="primary" wide className="mt-3" onClick={dismiss}>
        {action}
      </Button>
    </>
  );
}
