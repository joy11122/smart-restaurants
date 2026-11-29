import { z } from "zod";

const money = z.number().finite().min(0).max(100000000).refine((value) => Math.abs(value * 100 - Math.round(value * 100)) < 1e-8, "Use no more than two decimal places.");

export const updateCheckDiscountSchema = z.object({
  discountType: z.enum(["none", "fixed", "percent"]),
  discountValue: money,
  discountReason: z.string().trim().max(160).default(""),
}).superRefine((value, context) => {
  if (value.discountType === "none" && value.discountValue !== 0) {
    context.addIssue({ code: "custom", path: ["discountValue"], message: "No-discount checks must use zero." });
  }
  if (value.discountType === "percent" && value.discountValue > 100) {
    context.addIssue({ code: "custom", path: ["discountValue"], message: "Percentage discount cannot exceed 100%." });
  }
});

export const createPaymentSchema = z.object({
  idempotencyKey: z.string().trim().min(12).max(100),
  method: z.enum(["cash", "card", "mobile_money", "bank_transfer", "other"]),
  amount: money.refine((value) => value > 0, "Payment must be greater than zero."),
  cashReceived: money.optional(),
  reference: z.string().trim().max(100).default(""),
}).superRefine((value, context) => {
  if (value.method === "cash" && (value.cashReceived === undefined || value.cashReceived < value.amount)) {
    context.addIssue({ code: "custom", path: ["cashReceived"], message: "Cash received must cover the payment amount." });
  }
  if (value.method !== "cash" && value.cashReceived !== undefined) {
    context.addIssue({ code: "custom", path: ["cashReceived"], message: "Cash received is only valid for cash payments." });
  }
});
