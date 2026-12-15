import { cx } from "@/utils/cx";
import { Caption } from "@/components/ui/list-row";

export type Stat = { label: string; value: string; good?: boolean };

/** Four headline figures in a row (two by two on phones), separated by thin rules. */
export function StatGrid({ stats }: { stats: Stat[] }) {
  return (
    <div className="grid grid-cols-4 max-[600px]:grid-cols-2 max-[600px]:gap-y-3">
      {stats.map((s, i) => (
        <div
          key={s.label}
          className={cx(
            "border-l border-bd pl-4",
            i === 0 && "border-0 pl-0",
            i === 2 && "max-[600px]:border-0 max-[600px]:pl-0",
          )}
        >
          <Caption>{s.label}</Caption>
          <b
            className={cx(
              "mt-0.5 block text-[15px] font-semibold whitespace-nowrap tabular-nums",
              s.good && "text-pos",
            )}
          >
            {s.value}
          </b>
        </div>
      ))}
    </div>
  );
}
