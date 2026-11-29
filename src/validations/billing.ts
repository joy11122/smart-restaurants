import { z } from "zod";

export const createBillingCheckSchema = z.object({
  sessionId: z.string().regex(/^[a-f\d]{24}$/i),
  discount: z.object({
    type: z.enum(["none", "fixed", "percent"]),
    value: z.coerce.number().min(0).max(1000000),
  }).optional(),
});

export const createPaymentSchema = z.object({
  idempotencyKey: z.string().trim().min(12).max(120),
  method: z.enum(["cash", "card", "manual", "bkash", "nagad", "rocket"]),
  amount: z.coerce.number().positive().max(10000000),
  received: z.coerce.number().positive().max(10000000),
  reference: z.string().trim().max(120).optional().default(""),
}).refine((value) => value.received >= value.amount, {
  message: "Received amount must cover the payment amount.",
  path: ["received"],
});
