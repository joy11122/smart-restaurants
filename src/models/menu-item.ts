import { Schema, model, models } from "mongoose";

const localizedTextSchema = new Schema({ en: { type: String, required: true, trim: true, maxlength: 120 }, bn: { type: String, trim: true, maxlength: 120, default: "" } }, { _id: false });
const modifierOptionSchema = new Schema({
  name: { type: localizedTextSchema, required: true },
  price: { type: Number, min: 0, max: 1000000, default: 0 },
  isAvailable: { type: Boolean, default: true },
}, { _id: true });
const modifierGroupSchema = new Schema({
  name: { type: localizedTextSchema, required: true },
  required: { type: Boolean, default: false },
  minSelections: { type: Number, min: 0, max: 20, default: 0 },
  maxSelections: { type: Number, min: 1, max: 20, default: 1 },
  options: { type: [modifierOptionSchema], default: [] },
}, { _id: true });
const menuItemSchema = new Schema({
  tenantId: { type: Schema.Types.ObjectId, ref: "Tenant", required: true, index: true },
  branchId: { type: Schema.Types.ObjectId, ref: "Branch", required: true, index: true },
  categoryId: { type: Schema.Types.ObjectId, ref: "MenuCategory", required: true, index: true },
  name: { type: localizedTextSchema, required: true },
  description: { type: String, trim: true, maxlength: 1000, default: "" },
  price: { type: Number, required: true, min: 0, max: 1000000 },
  imageUrl: { type: String, trim: true, maxlength: 2048, default: "" },
  kitchenStation: { type: String, trim: true, maxlength: 40, default: "General" },\n  dietaryTags: { type: [String], enum: ["vegetarian", "vegan", "halal", "gluten_free", "spicy"], default: [] },
  modifierGroups: { type: [modifierGroupSchema], default: [] },
  isAvailable: { type: Boolean, default: true },
  sortOrder: { type: Number, min: 0, default: 0 },
}, { timestamps: true, versionKey: false });
menuItemSchema.index({ tenantId: 1, branchId: 1, categoryId: 1, sortOrder: 1 });
menuItemSchema.index({ tenantId: 1, branchId: 1, isAvailable: 1 });
export const MenuItem = models.MenuItem || model("MenuItem", menuItemSchema);
