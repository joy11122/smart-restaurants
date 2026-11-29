import { z } from "zod";

const objectId = z.string().regex(/^[a-f\\d]{24}$/i, "Invalid identifier.");
const slug = z.string().trim().min(2).max(48).regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, "Use lowercase letters, numbers and hyphens.");

export const createBranchSchema = z.object({
  name: z.string().trim().min(2).max(120),
  slug,
  address: z.string().trim().min(5).max(300),
  city: z.string().trim().min(2).max(80),
  phone: z.string().trim().max(30).optional().default(""),
  timezone: z.string().trim().min(3).max(80).default("Asia/Dhaka"),
  serviceChargePercent: z.coerce.number().min(0).max(30).default(0),
  vatPercent: z.coerce.number().min(0).max(30).default(0),
  receiptFooter: z.string().trim().max(240).optional().default(""),
});

export const updateBranchSchema = createBranchSchema.partial().extend({
  isActive: z.boolean().optional(),
});

export const createTableSchema = z.object({
  name: z.string().trim().min(1).max(40),
  section: z.string().trim().max(60).optional().default("Main"),
  capacity: z.coerce.number().int().min(1).max(30).default(4),
});

export const updateTableSchema = z.object({
  name: z.string().trim().min(1).max(40).optional(),
  section: z.string().trim().max(60).optional(),
  capacity: z.coerce.number().int().min(1).max(30).optional(),
  status: z.enum(["available", "occupied", "reserved", "inactive"]).optional(),
});

export const branchParamsSchema = objectId;
