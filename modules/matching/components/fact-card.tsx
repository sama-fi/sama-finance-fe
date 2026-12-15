import type { ReactNode } from "react";
import { Card } from "@/components/ui/card";

/** A titled card of label/value lines, with an optional note under the title. */
export function FactCard({
  title,
  note,
  facts,
}: {
  title: string;
  note?: ReactNode;
  facts: Array<[string, string]>;
}) {
  return (
    <Card>
      <h2 className="text-lg font-semibold">{title}</h2>
      {note && <p className="mt-1.5 mb-2 text-[13px] leading-relaxed text-t3">{note}</p>}
      <div className="mt-1">
        {facts.map(([label, value]) => (
          <div
            key={label}
            className="flex items-baseline justify-between gap-4 border-t border-bd py-2.5 text-sm first:border-0"
          >
            <span className="text-t2">{label}</span>
            <span className="text-right font-medium">{value}</span>
          </div>
        ))}
      </div>
    </Card>
  );
}
