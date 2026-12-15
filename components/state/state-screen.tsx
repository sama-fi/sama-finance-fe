import type { ReactNode } from "react";
import { Scene } from "@/components/state/scene";

/** A full-page message with one of the two animated scenes (swap or rebalance), a title, a line of help and the actions. */
export function StateScreen({
  kind,
  title,
  children,
  actions,
  note,
}: {
  kind: "swap" | "rebalance";
  title: string;
  children?: ReactNode;
  actions?: ReactNode;
  note?: string;
}) {
  return (
    <main
      role="alert"
      className="mx-auto flex min-h-[70dvh] w-full max-w-120 flex-col items-center justify-center px-5 py-10 text-center"
    >
      <Scene kind={kind} className="mb-4 flex w-full justify-center" />
      <h1 className="text-[26px] font-semibold tracking-tight">{title}</h1>
      {children && <p className="mt-2 text-[15px] text-t2">{children}</p>}
      {actions && (
        <div className="mt-6 flex flex-wrap justify-center gap-2 phone:w-full phone:flex-col phone:[&>*]:w-full">
          {actions}
        </div>
      )}
      {note && <p className="mt-5 text-xs text-t3">{note}</p>}
    </main>
  );
}
