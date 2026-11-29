import { describe, expect, it } from "vitest";
import { createQrOrderSchema } from "@/validations/order";
import { calculateOrderTotals } from "@/lib/order-pricing";

describe("QR order validation", () => {
  const valid = { idempotencyKey: "order_request_123456", items: [{ itemId: "507f1f77bcf86cd799439011", quantity: 2 }] };
  it("accepts a valid order request", () => expect(createQrOrderSchema.safeParse(valid).success).toBe(true));
  it("rejects duplicate item lines", () => expect(createQrOrderSchema.safeParse({ ...valid, items: [...valid.items, ...valid.items] }).success).toBe(false));
  it("rejects invalid ids and quantities", () => expect(createQrOrderSchema.safeParse({ ...valid, items: [{ itemId: "bad", quantity: 0 }] }).success).toBe(false));
  it("requires a sufficiently long idempotency key", () => expect(createQrOrderSchema.safeParse({ ...valid, idempotencyKey: "short" }).success).toBe(false));
});

describe("order totals", () => {
  it("calculates service charge then VAT on subtotal plus service charge", () => {
    expect(calculateOrderTotals(1000, 5, 15)).toEqual({ subtotal: 1000, serviceCharge: 50, vat: 157.5, total: 1207.5 });
  });
  it("rounds money to two decimal places", () => {
    expect(calculateOrderTotals(10.555, 0, 0).subtotal).toBe(10.56);
  });
});
