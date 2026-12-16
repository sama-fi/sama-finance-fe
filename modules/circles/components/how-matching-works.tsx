import { Card } from "@/components/ui/card";
import { HOW_MATCHING_WORKS } from "../constants/view";

/** The three steps of a swap in a Circle. */
export function HowMatchingWorks() {
  return (
    <Card>
      <h2 className="mb-3 text-lg font-semibold">How matching works</h2>
      <ol className="flex flex-col gap-4">
        {HOW_MATCHING_WORKS.map((s, i) => (
          <li key={s.title} className="flex gap-3">
            <span className="grid size-6 shrink-0 place-items-center rounded-full bg-s2 text-xs font-semibold text-t2">
              {i + 1}
            </span>
            <span className="flex flex-col leading-snug">
              <b className="text-sm font-semibold">{s.title}</b>
              <small className="mt-0.5 text-[13px] text-t2">{s.body}</small>
            </span>
          </li>
        ))}
      </ol>
    </Card>
  );
}
