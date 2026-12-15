import type { ReactNode } from "react";
import { Card } from "@/components/ui/card";

/** Label on the left, value on the right; `gap` draws a separator before the row. */
export function DetailCard({
  title,
  rows,
}: {
  title?: string;
  rows: Array<{ label: string; value: ReactNode; gap?: boolean } | false | null | undefined>;
}) {
  return (
    <Card>
      {title && <h2 className="mb-1 text-lg font-semibold">{title}</h2>}
      {rows.map((row) =>
        row ? (
          <div
            key={row.label}
            className={`flex flex-wrap items-center justify-between gap-x-6 gap-y-1 py-2.5 text-sm ${row.gap ? "mt-1 border-t border-bd pt-3.5" : ""}`}
          >
            <span className="text-t2">{row.label}</span>
            <span className="flex flex-wrap items-center justify-end gap-1.5 text-right font-medium">
              {row.value}
            </span>
          </div>
        ) : null,
      )}
    </Card>
  );
}
