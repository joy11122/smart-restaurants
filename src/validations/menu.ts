import { z } from "zod";

const localizedText = z.object({
  en: z.string().trim().min(1).max(120),
  bn: z.string().trim().max(120).optional().default(""),
});
const slug = z.string().trim().toLowerCase().min(2).max(80).regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/);
export const createMenuCategorySchema = z.object({
  name: localizedText, slug, description: z.string().trim().max(500).optional().default(""),
  sortOrder: z.coerce.number().int().min(0).max(10000).optional().default(0),
});
export const updateMenuCategorySchema = createMenuCategorySchema.partial().extend({ isActive: z.boolean().optional() }).refine((v) => Object.keys(v).length > 0);
const modifierOption = z.object({ name: localizedText, price: z.coerce.number().min(0).max(1000000).default(0), isAvailable: z.boolean().default(true) });
const modifierGroup = z.object({
  name: localizedText, required: z.boolean().default(false),
  minSelections: z.coerce.number().int().min(0).max(20).default(0),
  maxSelections: z.coerce.number().int().min(1).max(20).default(1),
  options: z.array(modifierOption).min(1).max(30),
}).refine((v) => v.minSelections <= v.maxSelections);
export const createMenuItemSchema = z.object({
  kitchenStation: z.string().trim().min(1).max(40).default("General"),\n  categoryId: z.string().regex(/^[a-f\d]{24}$/i), name: localizedText,
  description: z.string().trim().max(1000).optional().default(""),
  price: z.coerce.number().min(0).max(1000000),
  imageUrl: z.string().trim().url().max(2048).or(z.literal("")).optional().default(""),
  dietaryTags: z.array(z.enum(["vegetarian","vegan","halal","gluten_free","spicy"])).max(5).optional().default([]),
  modifierGroups: z.array(modifierGroup).max(20).optional().default([]),
  sortOrder: z.coerce.number().int().min(0).max(10000).optional().default(0),
});
export const updateMenuItemSchema = createMenuItemSchema.partial().extend({ isAvailable: z.boolean().optional() }).refine((v) => Object.keys(v).length > 0);
