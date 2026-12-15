import Link from "next/link";
import { Card } from "@/components/ui/card";
import type { Circle } from "@/modules/circles/types/circles";
import { circleName } from "@/modules/circles/constants/circles";
import { tokenLabel } from "@/modules/swap/utils/quote";
import { STOCK_DESCRIPTIONS } from "../constants/market";
import type { Stock } from "../types/market";

/** What the company does and where it trades on SAMA. */
export function StockAbout({ stock, circles }: { stock: Stock; circles: Circle[] }) {
  const label = tokenLabel(stock.symbol);
  return (
    <Card>
      <h2 className="mb-2 text-lg font-semibold">About {label}</h2>
      <p className="text-sm leading-relaxed text-t2">
        {stock.name} {STOCK_DESCRIPTIONS[stock.symbol.replace(/X$/, "")] ?? "is a listed company"}. {label} is
        a tokenized {stock.name} share on Solana that follows its stock price.
      </p>
      <p className="mt-2.5 text-sm leading-relaxed text-t2">
        {circles.length ? (
          <>
            On SAMA it trades in {circles.length} Circle{circles.length > 1 ? "s" : ""}:{" "}
            {circles.map((c, i) => (
              <span key={c.id}>
                {i > 0 && ", "}
                <Link href={`/circles/${c.id}`} className="text-act hover:underline">
                  {circleName(c)}
                </Link>
              </span>
            ))}
            . People going opposite ways are matched at the reference price, and an unmatched order expires
            without trading.
          </>
        ) : (
          "It has no Circle on SAMA yet, so swaps fill on Jupiter at the market price."
        )}
      </p>
      <p className="mt-2.5 text-[13px] text-t3">
        Prices come from CoinGecko; trades are real orders on Solana devnet.
      </p>
    </Card>
  );
}
