import { Card } from "@/components/ui/card";
import { HOW_STEPS } from "../constants/matching";

/** The headline and the four steps of a round. */
export function StepGrid() {
  return (
    <Card>
      <h2 className="text-[22px] leading-tight font-semibold">One signature. One fair price. Always a result.</h2>
      <p className="mt-1.5 max-w-170 text-sm leading-relaxed text-t2">
        You sign one order to move from one stock to another, or to rebalance to a target. You never need to know who is on the other side or how a ring works. SAMA collects orders into short sealed rounds and matches them at the reference price. An order that is not matched expires and nothing is traded, and you can then swap the rest yourself.
      </p>
      <div className="mt-5 grid grid-cols-4 gap-3 max-[1100px]:grid-cols-2 max-[600px]:grid-cols-1">
        {HOW_STEPS.map((s, i) => (
          <div key={s.title} className="flex flex-col gap-2 rounded-2xl bg-field p-4">
            <span className="grid size-7 place-items-center rounded-full bg-s2 text-[13px] font-semibold text-t2">{i + 1}</span>
            <b className="text-[15px] font-semibold">{s.title}</b>
            <p className="text-[13px] leading-relaxed text-t2">{s.body}</p>
            <div className="mt-auto flex flex-wrap gap-1.5 pt-1">
              {s.tags.map((t) => (
                <span key={t} className="rounded-full bg-s2 px-2.5 py-0.5 text-xs font-medium text-t2">
                  {t}
                </span>
              ))}
            </div>
          </div>
        ))}
      </div>
    </Card>
  );
}
