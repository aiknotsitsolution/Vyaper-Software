import test from "node:test";
import assert from "node:assert/strict";
import { computeDocument, parseTaxRate, paymentStatus } from "../src/calc.js";

test("parseTaxRate understands frontend labels", () => {
  assert.equal(parseTaxRate("GST@18%"), 18);
  assert.equal(parseTaxRate("None"), 0);
  assert.equal(parseTaxRate(5), 5);
});

test("exclusive tax with discount and round off", () => {
  const r = computeDocument([{ qty: 3, price: 100, discountPct: 10, taxPct: 18 }]);
  assert.equal(r.subTotal, 270);
  assert.equal(r.discountTotal, 30);
  assert.equal(r.taxTotal, 48.6);
  assert.equal(r.total, 319); // 318.6 rounded
  assert.equal(r.roundOffAmount, 0.4);
});

test("inclusive tax keeps the entered amount", () => {
  const r = computeDocument([{ qty: 1, price: 118, taxPct: 18, taxInclusive: true }], { roundOff: false });
  assert.equal(r.total, 118);
  assert.equal(r.taxTotal, 18);
  assert.equal(r.subTotal, 100);
});

test("payment status", () => {
  assert.equal(paymentStatus(100, 0), "unpaid");
  assert.equal(paymentStatus(100, 40), "partial");
  assert.equal(paymentStatus(100, 100), "paid");
});
