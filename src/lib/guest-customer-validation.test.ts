import { describe, expect, it } from "vitest";
import { createQrOrderSchema } from "@/validations/order";

describe("guest details on QR orders", () => {
  const order = {
    idempotencyKey: "guest_capture_order_123",
    items: [{ itemId: "507f1f77bcf86cd799439011", quantity: 1 }],
  };

  it("keeps guest details optional for anonymous ordering", () => {
    expect(createQrOrderSchema.safeParse(order).success).toBe(true);
  });

  it("accepts valid contact details and explicit marketing consent", () => {
    const result = createQrOrderSchema.safeParse({
      ...order,
      guest: { name: "Guest", phone: "+8801712345678", email: "guest@example.com", marketingConsent: true },
    });
    expect(result.success).toBe(true);
  });

  it("rejects malformed email and phone values", () => {
    expect(createQrOrderSchema.safeParse({ ...order, guest: { email: "not-an-email" } }).success).toBe(false);
    expect(createQrOrderSchema.safeParse({ ...order, guest: { phone: "abc" } }).success).toBe(false);
  });
});
