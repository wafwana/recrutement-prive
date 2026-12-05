import test from "node:test";
import assert from "node:assert/strict";
import { calculateBillingTotals, calculatePercentageAmount } from "../lib/owner/billing-calculation";

test("billing calculation uses cent precision for quantities, discount and VAT", () => {
  const result = calculateBillingTotals([
    { description: "Mission", quantity: 3, unitAmount: "19.99", discountPercent: 10 },
  ], 20);
  assert.deepEqual(result, {
    lines: [{ description: "Mission", quantity: 3, unitAmount: 19.99, discountPercent: 10, totalHt: 53.97 }],
    amountHt: 53.97,
    amountTva: 10.79,
    amountTtc: 64.76,
  });
});

test("billing calculation rejects invalid amounts, discounts and arbitrary VAT rates", () => {
  assert.throws(() => calculateBillingTotals([{ description: "x", quantity: 1, unitAmount: "1.999" }], 20));
  assert.throws(() => calculateBillingTotals([{ description: "x", quantity: 1, unitAmount: "10", discountPercent: 101 }], 20));
  assert.throws(() => calculateBillingTotals([{ description: "x", quantity: 1, unitAmount: "10" }], 17));
});

test("billing calculation remains exact at high supported amounts", () => {
  const result = calculateBillingTotals([{ description: "Mission", quantity: 10000, unitAmount: "999999999.99" }], 20);
  assert.equal(result.amountHt, 9999999999900);
  assert.equal(result.amountTva, 1999999999980);
  assert.equal(result.amountTtc, 11999999999880);
  assert.equal(calculatePercentageAmount(result.amountTtc, 35), 4199999999958);
});
