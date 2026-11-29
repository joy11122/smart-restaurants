import { describe, expect, it } from "vitest";
import { calculateBillingTotals, calculateCashChange } from "@/lib/billing";

describe("billing calculations", () => {
  it("calculates service charge then VAT using integer poisha", () => {
    expect(calculateBillingTotals({ subtotalPoisha: 10000, serviceChargePercent: 10, vatPercent: 5 })).toEqual({
      subtotalPoisha: 10000, serviceChargePoisha: 1000, vatPoisha: 550,
      discountPoisha: 0, totalPoisha: 11550,
    });
  });
  it("applies fixed and percentage discounts without allowing negative bills", () => {
    expect(calculateBillingTotals({ subtotalPoisha: 10000, serviceChargePercent: 0, vatPercent: 0, discount: { type: "fixed", value: 25 } }).totalPoisha).toBe(7500);
    expect(calculateBillingTotals({ subtotalPoisha: 10000, serviceChargePercent: 0, vatPercent: 0, discount: { type: "percent", value: 10 } }).totalPoisha).toBe(9000);
    expect(calculateBillingTotals({ subtotalPoisha: 10000, serviceChargePercent: 0, vatPercent: 0, discount: { type: "percent", value: 100 } }).totalPoisha).toBe(0);
  });
  it("rejects invalid rates and discounts", () => {
    expect(() => calculateBillingTotals({ subtotalPoisha: 100, serviceChargePercent: 31, vatPercent: 0 })).toThrow();
    expect(() => calculateBillingTotals({ subtotalPoisha: 100, serviceChargePercent: 0, vatPercent: 0, discount: { type: "fixed", value: 2 } })).toThrow();
  });
  it("calculates cash change and rejects short payment", () => {
    expect(calculateCashChange(15000, 12000)).toBe(3000);
    expect(() => calculateCashChange(10000, 12000)).toThrow();
  });
});
