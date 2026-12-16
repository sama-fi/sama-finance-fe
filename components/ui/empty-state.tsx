import type { ReactNode } from "react";
import { Icon, type IconName } from "@/components/icons/icon";

/** Centered empty or placeholder state with an icon tile, a title and a line of help. */
export function EmptyState({
  icon,
  title,
  children,
  action,
}: {
  icon: IconName;
  title: string;
  children?: ReactNode;
  action?: ReactNode;
}) {
  return (
    <div className="flex flex-col items-center gap-2 px-4 py-9 text-center text-t2">
      <div className="flex size-12 items-center justify-center rounded-2xl bg-s2 text-t2">
        <Icon name={icon} />
      </div>
      <b className="text-[15px] text-t1">{title}</b>
      {children && <span>{children}</span>}
      {action && <div className="mt-1.5 flex flex-wrap justify-center gap-2">{action}</div>}
    </div>
  );
}
