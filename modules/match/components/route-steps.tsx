import { Card } from "@/components/ui/card";
import { Icon } from "@/components/icons/icon";
import { addressUrl, txUrl } from "@/lib/solana";
import { tokenAmount } from "@/lib/format";
import { tokenLabel } from "@/modules/swap/utils/quote";
import { venueNow } from "@/modules/route/utils/route";
import type { Result } from "../types/match";

type Step = { title: string; detail: string; tone: "done" | "wait" | "none" | "bad"; href?: string; link?: string };

const TONE = {
  done: "text-pos",
  wait: "text-warn",
  none: "text-t3",
  bad: "text-neg",
} as const;

/** The two stages an order goes through, with the real state of each: SAMA matching first, then the pool for what is left. */
function stepsFor(entry: Result["executions"][number]): Step[] {
  const { placed: p, execution: e, route } = entry;
  const venue = venueNow() === "jupiter" ? "Jupiter" : "Meteora pool";
  const total = Number(e.sell_atoms) || 1;
  const left = Number(e.remaining_atoms);
  const matchedUnits = p.amount * (1 - left / total);
  const got = Number(BigInt(e.received_atoms)) / 10 ** p.buyDecimals;
  const first: Step = !e.final
    ? { title: `1 · SAMA match · round #${p.round}`, detail: "Waiting for the round to finish", tone: "wait" }
    : e.fills.length
      ? {
          title: `1 · SAMA match · round #${p.round}`,
          detail: `Matched ${tokenAmount(matchedUnits)} ${tokenLabel(p.from)} · received ${tokenAmount(got)} ${tokenLabel(p.to)}`,
          tone: "done",
          href: txUrl(e.fills[0]!.sig),
          link: "View fill",
        }
      : {
          title: `1 · SAMA match · round #${p.round}`,
          detail: "No match in this round. Your tokens were not moved",
          tone: "none",
          href: p.signature ? txUrl(p.signature) : addressUrl(p.order),
          link: "View order",
        };
  let second: Step;
  if (route?.status === "confirmed")
    second = {
      title: `2 · ${venue} · separate swap`,
      detail: `Swapped the unmatched part · received ${tokenAmount(Number(BigInt(route.received ?? "0")) / 10 ** p.buyDecimals)} ${tokenLabel(p.to)}`,
      tone: "done",
      href: txUrl(route.signature),
      link: "View swap",
    };
  else if (route?.status === "pending")
    second = { title: `2 · ${venue} · separate swap`, detail: "Waiting for confirmation", tone: "wait", href: txUrl(route.signature), link: "View swap" };
  else if (route?.status === "failed")
    second = { title: `2 · ${venue} · separate swap`, detail: "The swap failed. Nothing was traded", tone: "bad", href: txUrl(route.signature), link: "View swap" };
  else if (e.final && left > 0)
    second = {
      title: `2 · ${venue} · separate swap`,
      detail: `${tokenAmount((p.amount * left) / total)} ${tokenLabel(p.from)} is still unmatched. Swap it below, or keep it`,
      tone: "none",
    };
  else second = { title: `2 · ${venue} · separate swap`, detail: "Not needed. The whole order was matched", tone: "none" };
  return [first, second];
}

export function RouteSteps({ result }: { result: Result }) {
  return (
    <Card className="mt-3 w-full text-left">
      <h2 className="text-lg font-semibold">How your order went</h2>
      <div className="mt-2 grid gap-3">
        {result.executions.map((entry) => (
          <div key={entry.placed.order} className="border-t border-bd pt-3 first:border-0 first:pt-0">
            {result.executions.length > 1 && (
              <b className="text-sm">
                {tokenLabel(entry.placed.from)} → {tokenLabel(entry.placed.to)}
              </b>
            )}
            <ol className="mt-1 grid gap-2">
              {stepsFor(entry).map((s) => (
                <li key={s.title} className="flex items-start gap-2 text-[13px]">
                  <Icon
                    name={s.tone === "done" ? "check" : s.tone === "bad" ? "close" : "clock"}
                    size={16}
                    className={`mt-0.5 shrink-0 ${TONE[s.tone]}`}
                  />
                  <span className="min-w-0 flex-1">
                    <b>{s.title}</b>
                    <span className="block text-t2">{s.detail}</span>
                  </span>
                  {s.href && (
                    <a className="shrink-0 text-act hover:underline" href={s.href} target="_blank" rel="noreferrer">
                      {s.link}
                    </a>
                  )}
                </li>
              ))}
            </ol>
          </div>
        ))}
      </div>
    </Card>
  );
}
