import test from "node:test";
import assert from "node:assert/strict";
import { computeTotals, round2 } from "../src/calc.js";

test("round2 rounds to 2 decimals", () => {
  assert.equal(round2(1.005), 1.01);
  assert.equal(round2(10), 10);
});

test("computeTotals handles tax per line", () => {
  const r = computeTotals([{ qty: 2, price: 100, taxRate: 18 }, { qty: 1, price: 50 }]);
  assert.equal(r.subtotal, 250);
  assert.equal(r.tax, 36);
  assert.equal(r.total, 286);
  assert.equal(r.lines[0].amount, 236);
});
