"use client";

import { AnimatePresence, motion, useDragControls, useReducedMotion } from "motion/react";
import { createContext, useContext, useId, useState, type ReactNode } from "react";
import { Icon } from "@/components/icons/icon";
import { IconButton } from "@/components/ui/button";
import { usePhone } from "@/lib/hooks/use-phone";

const DrawerDismiss = createContext<() => void>(() => {});

/** Closes the nearest drawer with its slide-out animation. */
export const useDrawerDismiss = () => useContext(DrawerDismiss);

/**
 * Side sheet on the native `<dialog>` element. On desktop it slides in from the right; on phones it is a bottom
 * sheet with a grabber that can be dragged down to close. Focus trap, Escape and inert page come from the browser.
 * `onClose` runs once the exit animation has finished.
 */
export function Drawer({
  title,
  onClose,
  children,
}: {
  title: string;
  onClose: () => void;
  children: ReactNode;
}) {
  const id = useId();
  const phone = usePhone();
  const drag = useDragControls();
  const [open, setOpen] = useState(true);
  const dismiss = () => setOpen(false);
  const reduce = useReducedMotion();
  const off = reduce ? { opacity: 0 } : phone ? { y: "100%" } : { x: "100%" };
  const on = reduce ? { opacity: 1 } : phone ? { y: 0 } : { x: 0 };
  // In: a critically damped spring (no overshoot) so it settles softly. Out: a short ease-in so it leaves briskly.
  const spring = {
    type: "spring" as const,
    stiffness: phone ? 380 : 320,
    damping: phone ? 38 : 34,
    mass: 0.9,
  };
  const leave = { duration: 0.26, ease: [0.4, 0, 0.9, 0.6] as [number, number, number, number] };

  return (
    <dialog
      ref={(el) => {
        if (el && !el.open) el.showModal();
      }}
      aria-labelledby={id}
      onCancel={(e) => {
        e.preventDefault();
        dismiss();
      }}
      onClick={(e) => e.target === e.currentTarget && dismiss()}
      className="fixed inset-0 m-0 size-full max-h-none max-w-none overflow-hidden bg-transparent p-0 text-t1 backdrop:bg-transparent"
    >
      <AnimatePresence onExitComplete={onClose}>
        {open && (
          <>
            <motion.div
              key="scrim"
              aria-hidden
              className="absolute inset-0 bg-scrim backdrop-blur-[2px]"
              onClick={dismiss}
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0, transition: { duration: 0.24, ease: "easeIn" } }}
              transition={{ duration: 0.32, ease: "easeOut" }}
            />
            <motion.aside
              key="panel"
              className="absolute right-0 bottom-0 flex flex-col bg-s1 will-change-transform phone:inset-x-0 phone:max-h-[90dvh] phone:w-full phone:rounded-t-3xl desk:inset-y-0 desk:w-105"
              initial={off}
              animate={on}
              exit={{ ...off, transition: leave }}
              transition={spring}
              drag={phone ? "y" : false}
              dragControls={drag}
              dragListener={false}
              dragConstraints={{ top: 0, bottom: 0 }}
              dragElastic={{ top: 0, bottom: 0.6 }}
              dragTransition={{ bounceStiffness: 420, bounceDamping: 40 }}
              onDragEnd={(_, info) => (info.offset.y > 100 || info.velocity.y > 500) && dismiss()}
            >
              <div className="touch-none select-none" onPointerDown={(e) => phone && drag.start(e)}>
                <div className="mx-auto mt-2 hidden h-1 w-10 rounded-full bg-bd phone:block" aria-hidden />
                <div className="flex items-center justify-between py-3 pr-4 pl-6 phone:pl-5 desk:py-4">
                  <h2 id={id} className="text-lg font-semibold tracking-tight">
                    {title}
                  </h2>
                  <IconButton
                    label={`Close ${title.toLowerCase()}`}
                    className="phone:size-9 phone:rounded-full phone:bg-s2"
                    onClick={dismiss}
                  >
                    <Icon name="close" />
                  </IconButton>
                </div>
              </div>
              <motion.div
                className="flex-1 overflow-auto overscroll-contain px-6 pt-1 pb-8 phone:px-4 phone:pb-[max(24px,env(safe-area-inset-bottom))]"
                initial={reduce ? false : { opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.1, duration: 0.35, ease: [0.16, 1, 0.3, 1] }}
              >
                <DrawerDismiss.Provider value={dismiss}>{children}</DrawerDismiss.Provider>
              </motion.div>
            </motion.aside>
          </>
        )}
      </AnimatePresence>
    </dialog>
  );
}
