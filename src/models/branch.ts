import { Schema, model, models } from "mongoose";

const branchSchema = new Schema({
  tenantId: { type: Schema.Types.ObjectId, ref: "Tenant", required: true, index: true },
  name: { type: String, required: true, trim: true, maxlength: 120 },
  slug: { type: String, required: true, lowercase: true, trim: true },
  address: { type: String, required: true, trim: true },
  city: { type: String, required: true, trim: true },
  phone: { type: String, trim: true, default: "" },
  timezone: { type: String, trim: true, default: "Asia/Dhaka" },
  serviceChargePercent: { type: Number, min: 0, max: 30, default: 0 },
  vatPercent: { type: Number, min: 0, max: 30, default: 0 },
  receiptFooter: { type: String, trim: true, maxlength: 240, default: "" },
  isDefault: { type: Boolean, default: false },
  isActive: { type: Boolean, default: true },
}, { timestamps: true, versionKey: false });

branchSchema.index({ tenantId: 1, slug: 1 }, { unique: true });
branchSchema.index({ tenantId: 1, isDefault: 1 });

export const Branch = models.Branch || model("Branch", branchSchema);
