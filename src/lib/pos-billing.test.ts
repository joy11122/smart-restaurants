import { describe, expect, it } from "vitest";
import { calculateCashChange, calculateCheckTotals, getPaymentStatus } from "@/lib/pos-billing";
import { createPaymentSchema, updateCheckDiscountSchema } from "@/validations/pos";

describe("POS billing calculations", () => {
  it("applies fixed and percentage discounts before service charge and VAT", () => {
    expect(calculateCheckTotals(1000, "fixed", 100, 10, 5)).toEqual({
      subtotal: 1000, discountAmount: 100, serviceCharge: 90, vat: 49.5, total: 1039.5,
    });
    expect(calculateCheckTotals(1000, "percent", 10, 0, 0).discountAmount).toBe(100);
  });
  it("caps fixed discounts at subtotal", () => {
    expect(calculateCheckTotals(50, "fixed", 100, 0, 0).total).toBe(0);
  });
  it("rounds discount, service charge and VAT independently to currency precision", () => {
    expect(calculateCheckTotals(19.99, "percent", 12.5, 7.5, 5)).toEqual({
      subtotal: 19.99, discountAmount: 2.5, serviceCharge: 1.31, vat: 0.94, total: 19.74,
    });
  });
  it("tracks partial and completed settlements", () => {
    expect(getPaymentStatus(100, 0)).toBe("open");
    expect(getPaymentStatus(100, 40)).toBe("partial");
    expect(getPaymentStatus(100, 100)).toBe("paid");
  });
  it("validates payment methods, cash tender, and currency precision", () => {
    expect(createPaymentSchema.safeParse({ idempotencyKey: "stable-payment-key-1", method: "cash", amount: 50, cashReceived: 60 }).success).toBe(true);
    expect(createPaymentSchema.safeParse({ idempotencyKey: "stable-payment-key-2", method: "cash", amount: 50, cashReceived: 40 }).success).toBe(false);
    expect(createPaymentSchema.safeParse({ idempotencyKey: "stable-payment-key-3", method: "card", amount: 10.123 }).success).toBe(false);
  });
  it("validates discounts and percentage limits", () => {
    expect(updateCheckDiscountSchema.safeParse({ discountType: "percent", discountValue: 15 }).success).toBe(true);
    expect(updateCheckDiscountSchema.safeParse({ discountType: "percent", discountValue: 101 }).success).toBe(false);
    expect(updateCheckDiscountSchema.safeParse({ discountType: "none", discountValue: 10 }).success).toBe(false);
  });
  it("calculates cash change to two decimal places", () => {
    expect(calculateCashChange(87.5, 100)).toBe(12.5);
  });
});
