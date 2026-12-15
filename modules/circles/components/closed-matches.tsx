"use client";

import { useState } from "react";
import { Icon } from "@/components/icons/icon";
import { Card } from "@/components/ui/card";
import { txUrl } from "@/lib/solana";
import { SavingAmount } from "./saved-fees";
import { clockTime } from "@/lib/format";
import type { ClosedMatch } from "../types/circles";

const FIRST = 5;
const STEP = 10;

/** The latest rounds that closed with a match. Shows the newest few; "Show more" adds ten at a time. */
export function ClosedMatches({ matches }: { matches: ClosedMatch[] }) {
  const [shown, setShown] = useState(FIRST);
  const rows = matches.slice(0, shown);
  const left = matches.length - rows.length;
  return (
    <Card>
      <h2 className="mb-1 text-lg font-semibold">Recent matches</h2>
      {rows.map((m) => (
        <div key={m.id} className="flex items-center gap-3 border-t border-bd py-3 first:border-0">
          <span className="grid size-8 shrink-0 place-items-center rounded-full bg-[color-mix(in_srgb,var(--pos)_14%,transparent)] text-pos">
            <Icon name="check" size={16} />
          </span>
          <span className="flex flex-1 flex-col leading-tight">
            <b className="text-sm font-semibold tabular-nums">{m.title}</b>
            <small className="mt-0.5 text-xs text-t2">{m.detail}</small>
            {m.savedUsd != null && (
              <small className="mt-1 text-xs text-t2">
                <SavingAmount value={m.savedUsd} /> vs quote · {m.comparison}
              </small>
            )}
          </span>
          <a
            href={txUrl(m.sig)}
            target="_blank"
            rel="noreferrer"
            className="text-xs text-act hover:underline"
          >
            {clockTime(m.at)} ↗
          </a>
        </div>
      ))}
      {(left > 0 || shown > FIRST) && matches.length > FIRST && (
        <div className="flex justify-center gap-4 border-t border-bd pt-3">
          {left > 0 && (
            <button
              type="button"
              onClick={() => setShown((n) => n + STEP)}
              className="text-[13px] font-semibold text-act hover:underline"
            >
              Show more ({left})
            </button>
          )}
          {shown > FIRST && (
            <button
              type="button"
              onClick={() => setShown(FIRST)}
              className="text-[13px] font-medium text-t2 hover:text-t1"
            >
              Show less
            </button>
          )}
        </div>
      )}
    </Card>
  );
}
