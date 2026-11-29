import { z } from "zod";

export const createQrOrderSchema = z.object({
  idempotencyKey: z.string().trim().min(16).max(100).regex(/^[a-zA-Z0-9_-]+$/),
  note: z.string().trim().max(500).optional().default(""),
  guest: z.object({
    name: z.string().trim().max(120).optional().default(""),
    phone: z.string().trim().max(24).refine((value) => !value || /^[+0-9().\\s-]{7,24}$/.test(value), "Enter a valid phone number.").optional().default(""),
    email: z.string().trim().email().max(254).optional().or(z.literal("")),
    marketingConsent: z.boolean().optional().default(false),
  }).optional(),
  items: z.array(z.object({
    itemId: z.string().regex(/^[a-f\d]{24}$/i),
    quantity: z.coerce.number().int().min(1).max(20),
    modifiers: z.array(z.object({
      groupId: z.string().regex(/^[a-f\d]{24}$/i),
      optionIds: z.array(z.string().regex(/^[a-f\d]{24}$/i)).max(20),
    })).max(20).optional().default([]),
  })).min(1).max(50).refine((items) => new Set(items.map((item) => item.itemId)).size === items.length, "Each menu item must appear once; adjust its quantity instead."),
});
