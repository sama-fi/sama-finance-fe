import assert from "node:assert/strict";
import test from "node:test";
import { POST } from "../../../app/api/rebalance/advice/route.ts";

test("a fixed allocation accepts explanations only for the current plan", async (t) => {
  const original = { ...process.env };
  t.after(() => {
    process.env = original;
  });
  Object.assign(process.env, {
    AI_BASE_URL: "https://example.invalid",
    AI_API_KEY: "test",
    AI_MODEL: "test",
  });
  const facts = {
    review: "drift",
    portfolioUsd: 1200,
    outside: [],
    notes: [],
    buysReduced: false,
    holdings: [
      { symbol: "NVDAX", valueUsd: 600, nowPct: 50, targetPct: 40 },
      { symbol: "USDC", valueUsd: 600, nowPct: 50, targetPct: 60 },
    ],
    band: { breached: true, furthest: "NVDAX", driftPts: 10, limitPts: 5 },
    orders: [{ from: "NVDAX", to: "USDC", usd: 120 }],
    market: [{ symbol: "NVDAX", trend: "up", revenueGrowthPct: 12 }],
  };
  const answer = {
    verdict: "rebalance_now",
    headline: "Review NVDAX",
    reasons: ["NVDAX is above its target."],
    target: null,
  };
  t.mock.method(globalThis, "fetch", async (_, { body }) => {
    const { messages } = JSON.parse(body);
    assert.match(messages[0].content, /allocation is fixed/);
    assert.match(messages[1].content, /"revenueGrowthPct":12/);
    return Response.json({ choices: [{ message: { content: JSON.stringify(answer) } }] });
  });
  const request = () =>
    POST(new Request("http://localhost", { method: "POST", body: JSON.stringify(facts) }));
  assert.equal((await request()).status, 200);
  answer.target = { NVDAX: 50, USDC: 50 };
  assert.equal((await request()).status, 502);
  answer.target = null;
  facts.review = "hold";
  assert.equal((await request()).status, 502);
  facts.review = "quarterly";
  facts.band.breached = false;
  assert.equal((await request()).status, 200);
});
