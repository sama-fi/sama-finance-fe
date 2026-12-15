import type { Metadata } from "next";
import SwapPage from "@/modules/swap/page";

export const metadata: Metadata = { title: "Swap" };

export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ from?: string | string[]; to?: string | string[]; source?: string }>;
}) {
  const { from, to, source } = await searchParams;
  const sell = typeof from === "string" ? from.trim().toUpperCase() : undefined;
  const buy = typeof to === "string" ? to.trim().toUpperCase() : undefined;
  return (
    <SwapPage
      key={JSON.stringify([sell, buy, source])}
      circleReview={source === "circle"}
      from={sell}
      to={buy}
    />
  );
}
