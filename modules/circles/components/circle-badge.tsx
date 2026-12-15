import { cx } from "@/utils/cx";
import { STATUS_LABEL } from "../constants/view";
import type { CircleStatus } from "../types/circles";

const DOT: Record<CircleStatus, string> = { busy: "bg-pos", steady: "bg-match", quiet: "bg-t3" };
const TEXT: Record<CircleStatus, string> = { busy: "text-pos", steady: "text-match", quiet: "text-t2" };

/** How busy a Circle is, with a dot. */
export function CircleBadge({ status }: { status: CircleStatus }) {
  return (
    <span
      className={cx(
        "inline-flex items-center gap-1.5 rounded-full bg-s2 px-2.5 py-0.5 text-xs font-medium whitespace-nowrap",
        TEXT[status],
      )}
    >
      <i className={cx("size-1.5 rounded-full", DOT[status])} />
      {STATUS_LABEL[status]}
    </span>
  );
}
