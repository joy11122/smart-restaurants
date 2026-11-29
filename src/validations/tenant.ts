import { z } from "zod";

const slugSchema = z.string().trim().min(3).max(48).regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, "Use lowercase letters, numbers, and hyphens.");

export const createTenantSchema = z.object({
  restaurantName: z.string().trim().min(2).max(120),
  slug: slugSchema,
  businessType: z.enum(["restaurant", "cafe", "fine_dining", "other"]).default("restaurant"),
  contactEmail: z.string().trim().email().max(254),
  contactPhone: z.string().trim().max(30).optional().default(""),
  branchName: z.string().trim().min(2).max(120),
  address: z.string().trim().min(5).max(300),
  city: z.string().trim().min(2).max(80),
  locale: z.enum(["bn", "en", "bi"]).default("en"),
});

export type CreateTenantInput = z.infer<typeof createTenantSchema>;

export const tenantAdminActionSchema = z.discriminatedUnion("action", [
  z.object({ action: z.literal("approve"), tenantId: z.string().regex(/^[a-f\d]{24}$/i) }),
  z.object({ action: z.literal("suspend"), tenantId: z.string().regex(/^[a-f\d]{24}$/i), reason: z.string().trim().min(5).max(500) }),
  z.object({ action: z.literal("reactivate"), tenantId: z.string().regex(/^[a-f\d]{24}$/i) }),
]);
