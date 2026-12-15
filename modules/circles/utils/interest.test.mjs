import test from "node:test";
import assert from "node:assert/strict";
import { InterestBook } from "./interest-book.ts";
import { gainPct, matchesPlan } from "./interest.ts";

const sell = { from: "NVDAX", to: "USDC", usd: 120 };
const buy = { from: "USDC", to: "NVDAX", usd: 100 };
test("manual search rejects invalid pair and amounts", () => {
  const book = new InterestBook();
  for (const invalid of [
    { usd: NaN },
    { usd: Infinity },
    { usd: 0 },
    { from: "USDC" },
    { to: "X\nY" },
    { to: null },
  ])
    assert.equal(book.issue({ ...sell, ...invalid }, 0), undefined);
});

test("closest reverse interest wins once, caps size and expires after disconnect", () => {
  const book = new InterestBook();
  const small = book.join(book.issue({ ...sell, usd: 20 }, 0), "a", 0);
  const ticket = book.issue(sell, 0);
  const large = book.join(ticket, "b", 0);
  assert.equal(book.join(ticket, "c", 0), undefined);
  const buyer = book.join(book.issue(buy, 1), "c", 1);
  assert.equal(buyer.match.usd, 100);
  assert.deepEqual(book.poll(large.token, 2).match, buyer.match);
  assert.equal(book.poll(small.token, 2).match, null);
  assert.equal(book.poll(large.token, 30003), undefined);
});

test("same wallet cannot self-match and old tickets cannot be replayed", () => {
  const book = new InterestBook();
  book.join(book.issue(sell, 0), "a", 0);
  assert.equal(book.join(book.issue(buy, 0), "a", 0).match, null);
  assert.equal(book.join(book.issue(sell, 0), "b", 120001), undefined);
});

test("submission keeps a match available until the current round closes", () => {
  const book = new InterestBook();
  const a = book.join(book.issue(sell, 0), "a", 0);
  const b = book.join(book.issue(buy, 0), "b", 0);
  assert.equal(book.submitted(a.token, b.match.id, 12000, 1), true);
  book.leave(a.token);
  assert.deepEqual(book.poll(b.token, 10000).match, b.match);
  assert.equal(book.poll(b.token, 12000).match, null);
});

test("use remaining weighted cost only when the full balance reconciles", () => {
  const fills = [
    { ts: 2, sell_symbol: "NVDAX", give_ui: 1 },
    { ts: 1, buy_symbol: "NVDAX", receive_ui: 3, usd: 300 },
  ];
  assert.equal(gainPct(fills, "NVDAX", 2, 110), 10);
  assert.equal(gainPct(fills, "NVDAX", 2, 80), -20);
  assert.equal(gainPct(fills, "NVDAX", 3, 110), null);
  assert.equal(gainPct([], "NVDAX", 2, 110), null);
  assert.equal(matchesPlan(sell, [buy]), false);
  assert.equal(matchesPlan(sell, [{ ...sell, usd: 90 }]), false);
});
