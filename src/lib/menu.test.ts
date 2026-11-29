import { describe, expect, it } from "vitest";
import { createMenuCategorySchema, createMenuItemSchema, updateMenuItemSchema } from "@/validations/menu";
describe("menu validation", () => {
  it("accepts bilingual category names and slug", () => {
    expect(createMenuCategorySchema.safeParse({ name: { en: "Main Course", bn: "প্রধান খাবার" }, slug: "main-course" }).success).toBe(true);
  });
  it("rejects invalid category slug", () => {
    expect(createMenuCategorySchema.safeParse({ name: { en: "Food" }, slug: "Main Course" }).success).toBe(false);
  });
  it("accepts item price and optional modifier choices", () => {
    const result = createMenuItemSchema.safeParse({ categoryId: "507f1f77bcf86cd799439011", name: { en: "Burger", bn: "বার্গার" }, price: "350", modifierGroups: [{ name: { en: "Size" }, required: true, minSelections: 1, maxSelections: 1, options: [{ name: { en: "Large" }, price: "80" }] }] });
    expect(result.success).toBe(true);
    if (result.success) expect(result.data.price).toBe(350);
  });
  it("rejects inconsistent modifier selection bounds", () => {
    expect(createMenuItemSchema.safeParse({ categoryId: "507f1f77bcf86cd799439011", name: { en: "Tea" }, price: 20, modifierGroups: [{ name: { en: "Sugar" }, minSelections: 2, maxSelections: 1, options: [{ name: { en: "Extra" } }] }] }).success).toBe(false);
  });
  it("supports availability-only updates", () => {
    expect(updateMenuItemSchema.safeParse({ isAvailable: false }).success).toBe(true);
  });
});
