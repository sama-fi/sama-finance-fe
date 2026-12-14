// Run: node --experimental-strip-types modules/route/utils/atoms.test.mjs
import assert from "node:assert/strict";
import { toAtoms } from "./atoms.ts";
assert.equal(toAtoms(1.5, 8), "150000000");
assert.equal(toAtoms(0.1 + 0.2, 8), "30000000");
assert.equal(toAtoms(200, 6), "200000000");
assert.equal(toAtoms(0.123456789, 6), "123456");
assert.equal(toAtoms(0, 6), "0");
assert.equal(toAtoms(-1, 6), "0");
assert.equal(toAtoms(NaN, 6), "0");
console.log("route atoms ok");
