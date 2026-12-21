import test from "node:test";
import assert from "node:assert/strict";
import { assertType, calculateDocumentTotals, calculateInventoryDeltas } from "../controller/documentController.js";

test("estimate quotations are supported sale documents without stock effects", () => {
  assert.doesNotThrow(() => assertType("sale", "estimate-quotation"));
  assert.deepEqual(calculateInventoryDeltas("estimate-quotation", [{ qty: 1 }]), []);
  assert.throws(() => assertType("sale", "unknown-document"), /Document type not found/);
});

test("document totals calculate per-line GST and round off", () => {
  const result = calculateDocumentTotals([
    { name: "Item A", qty: 2, price: 100, taxPct: 18 },
    { name: "Item B", qty: 1, price: 50, taxPct: 5 },
  ], { roundOff: -0.5 });

  assert.equal(result.subtotal, 250);
  assert.equal(result.taxTotal, 38.5);
  assert.equal(result.roundOffAmount, -0.5);
  assert.equal(result.total, 288);
  assert.deepEqual(result.items.map((item) => item.amount), [236, 52.5]);
});

test("document totals default missing tax and round off to zero", () => {
  const result = calculateDocumentTotals([{ name: "Service", qty: 1, price: 25 }]);

  assert.equal(result.taxTotal, 0);
  assert.equal(result.total, 25);
  assert.equal(result.items[0].taxAmt, 0);
});

test("stock-affecting sales and purchase documents use the correct inventory direction", () => {
  const itemId = "65d000000000000000000001";
  const line = [{ itemId, qty: 3 }];

  assert.deepEqual(calculateInventoryDeltas("sale-invoice", line), [{ itemId, delta: -3 }]);
  assert.deepEqual(calculateInventoryDeltas("purchase-bill", line), [{ itemId, delta: 3 }]);
  assert.deepEqual(calculateInventoryDeltas("sale-return", line), [{ itemId, delta: 3 }]);
  assert.deepEqual(calculateInventoryDeltas("purchase-return", line), [{ itemId, delta: -3 }]);
  assert.deepEqual(calculateInventoryDeltas("sale-invoice", line, line), []);
});
