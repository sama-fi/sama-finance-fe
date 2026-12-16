import assert from "node:assert/strict";
import { parseIntent, mentionedAsset } from "./assistant-intents.ts";

const assets = [
  { symbol: "NVDAX", label: "NVDAx", name: "NVIDIA xStock" },
  { symbol: "TSLAX", label: "TSLAx", name: "Tesla xStock" },
  { symbol: "USDC", label: "USDC", name: "USD Coin" },
];

assert.deepEqual(parseIntent("top circles", assets), { kind: "circles", symbol: null });
assert.deepEqual(parseIntent("Show me the best Circle for NVDAx", assets), { kind: "circles", symbol: "NVDAX" });
assert.deepEqual(parseIntent("cari circle teratas", assets), { kind: "circles", symbol: null });
assert.deepEqual(parseIntent("price of NVDAx", assets), { kind: "price", symbol: "NVDAX" });
assert.deepEqual(parseIntent("harga tesla sekarang", assets), { kind: "price", symbol: "TSLAX" });
assert.deepEqual(parseIntent("chart TSLAX", assets), { kind: "price", symbol: "TSLAX" });
assert.deepEqual(parseIntent("what is the price?", assets), { kind: "price", symbol: null });
// ordinary questions go to the AI
assert.equal(parseIntent("Why rebalance now?", assets), null);
assert.equal(parseIntent("What is my biggest risk?", assets), null);
// "circle" alone, without a request word, is not a lookup
assert.equal(parseIntent("what is a circle", assets), null);
// a symbol inside another word is not a mention
assert.equal(mentionedAsset("tslaxyz", assets), null);
// a start of a name counts when it points at one asset
assert.deepEqual(parseIntent("harga nvd", assets), { kind: "price", symbol: "NVDAX" });
assert.deepEqual(parseIntent("berapa harga nvda", assets), { kind: "price", symbol: "NVDAX" });
assert.deepEqual(parseIntent("harga tesl", assets), { kind: "price", symbol: "TSLAX" });
// too short, or common words, do not
assert.deepEqual(parseIntent("harga nv", assets), { kind: "price", symbol: null });
assert.deepEqual(parseIntent("price for the top", assets), { kind: "price", symbol: null });
// two assets share the start: no guess
assert.deepEqual(parseIntent("price ts", assets), { kind: "price", symbol: null });
assert.equal(mentionedAsset("harga us", [...assets, { symbol: "USDT", label: "USDT", name: "Tether" }]), null);
assert.deepEqual(parseIntent("berita nvda terbaru", assets), { kind: "news", symbol: "NVDAX" });
assert.deepEqual(parseIntent("any news?", assets), { kind: "news", symbol: null });
assert.deepEqual(parseIntent("indikator tslax", assets), { kind: "gauge", symbol: "TSLAX" });
assert.deepEqual(parseIntent("show RSI for tesla", assets), { kind: "gauge", symbol: "TSLAX" });
console.log("assistant-intents ok");
