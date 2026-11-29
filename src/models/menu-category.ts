import { Schema, model, models } from "mongoose";

const localizedTextSchema = new Schema({ en: { type: String, required: true, trim: true, maxlength: 120 }, bn: { type: String, trim: true, maxlength: 120, default: "" } }, { _id: false });
const menuCategorySchema = new Schema({
  tenantId: { type: Schema.Types.ObjectId, ref: "Tenant", required: true, index: true },
  branchId: { type: Schema.Types.ObjectId, ref: "Branch", required: true, index: true },
  name: { type: localizedTextSchema, required: true },
  slug: { type: String, required: true, lowercase: true, trim: true },
  description: { type: String, trim: true, maxlength: 500, default: "" },
  sortOrder: { type: Number, min: 0, default: 0 },
  isActive: { type: Boolean, default: true },
}, { timestamps: true, versionKey: false });
menuCategorySchema.index({ tenantId: 1, branchId: 1, slug: 1 }, { unique: true });
menuCategorySchema.index({ tenantId: 1, branchId: 1, sortOrder: 1 });
export const MenuCategory = models.MenuCategory || model("MenuCategory", menuCategorySchema);
