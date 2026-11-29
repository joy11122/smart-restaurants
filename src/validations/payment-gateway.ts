import { z } from "zod";

export const sslCommerzConfigSchema = z.object({
  storeId: z.string().trim().min(1).max(30),
  storePassword: z.string().min(1).max(100),
  sandbox: z.boolean().default(true),
  enabled: z.boolean().default(false),
});
export const onlinePaymentSchema = z.object({
  idempotencyKey: z.string().trim().min(12).max(100),
});
