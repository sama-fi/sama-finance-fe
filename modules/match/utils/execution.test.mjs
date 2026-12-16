import { test } from "node:test";
import assert from "node:assert/strict";
import { breakdown, outcomeOf, routeReceived, validExecution } from "./execution.ts";

const placed = { owner: "u", sellMint: "A", buyMint: "B", amount: 1, sellAtoms: "100", minAtoms: "95" };
const fill = { sig: "sig", ring: 0, source: "sama", supplier: "t", bot: true, give: "70", receive: "70" };
const execution = {
  owner: "u",
  sell_mint: "A",
  buy_mint: "B",
  sell_atoms: "100",
  sama_atoms: "70",
  provider_atoms: "20",
  received_atoms: "90",
  remaining_atoms: "10",
  final: true,
  status: "partial",
  fills: [
    fill,
    {
      ...fill,
      sig: "sig2",
      ring: 1,
      source: "provider",
      supplier: "lp",
      bot: false,
      give: "20",
      receive: "20",
    },
  ],
};
const entry = { placed, execution };
test("test counters and providers are never included in peer totals", () => {
  const mix = breakdown([entry]);
  assert.equal(mix.peers, 0);
  assert.ok(Math.abs(mix.test - 0.7) < 1e-10);
  assert.equal(mix.provider, 0.2);
});
const unmatched = {
  ...execution,
  buy_mint: null,
  sama_atoms: "0",
  provider_atoms: "0",
  received_atoms: "0",
  remaining_atoms: "100",
  status: "unmatched",
  fills: [],
};
test("only confirmed external swap can replace a remainder", () => {
  const pct = (status) => breakdown([{ ...entry, route: { status, signature: "route" } }]).percentages;
  assert.deepEqual(pct("failed"), [70, 20, 0, 10, 0]);
  assert.deepEqual(pct("pending"), [70, 20, 0, 0, 10]);
  assert.deepEqual(pct("confirmed"), [70, 20, 10, 0, 0]);
});
test("validate order, minimum, unique receipts and provider classification", () => {
  assert.ok(validExecution(placed, execution));
  assert.ok(validExecution(placed, unmatched));
  for (const change of [
    { owner: "wrong" },
    { buy_mint: "Z" },
    { remaining_atoms: "0" },
    { sell_atoms: "101" },
    { final: "false" },
    { fills: [fill, fill] },
    { fills: [fill, { ...execution.fills[1], bot: true }] },
    { received_atoms: "85", fills: [{ ...fill, receive: "65" }, execution.fills[1]] },
  ]) {
    assert.equal(validExecution(placed, { ...execution, ...change }), false);
  }
  assert.equal(validExecution(placed, undefined), false);
});
test("an unfinished round stays pending, a closed empty round is unmatched", () => {
  assert.equal(outcomeOf([], 1), null);
  assert.equal(outcomeOf([{ execution: { ...execution, final: false } }], 1), null);
  assert.equal(outcomeOf([{ execution: unmatched }], 1), "none");
  assert.equal(outcomeOf([entry], 1), "partial");
  const filled = { execution: { ...execution, status: "filled", remaining_atoms: "0" } };
  assert.equal(outcomeOf([filled], 2), "partial");
  assert.equal(outcomeOf([filled], 1), "full");
});
test("rebalance weights by submitted value and preserves 100% after rounding", () => {
  const mix = breakdown([
    { ...entry, placed: { ...placed, usd: 1 } },
    { placed: { ...placed, amount: 100, usd: 2 }, execution: unmatched },
  ]);
  assert.deepEqual(mix.percentages, [23.3, 6.7, 0, 70, 0]);
});
test("both exact input debit and positive output for the signing owner are required", () => {
  const bal = (mint, amount, owner = "u") => ({ owner, mint, uiTokenAmount: { amount } });
  const before = [bal("A", "30"), bal("B", "3")];
  assert.equal(routeReceived(placed, "10", before, [bal("A", "20"), bal("B", "8")]), "5");
  assert.equal(routeReceived(placed, "10", before, [bal("A", "20"), bal("B", "8", "other")]), null);
  assert.equal(routeReceived(placed, "10", before, [bal("A", "21"), bal("B", "8")]), null);
});
