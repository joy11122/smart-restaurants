import { Schema, model, models, type InferSchemaType } from "mongoose";

const tenantSchema = new Schema({
  name: { type: String, required: true, trim: true, maxlength: 120 },
  slug: { type: String, required: true, lowercase: true, trim: true, match: /^[a-z0-9]+(?:-[a-z0-9]+)*$/ },
  businessType: { type: String, enum: ["restaurant", "cafe", "fine_dining", "other"], default: "restaurant" },
  contactEmail: { type: String, required: true, lowercase: true, trim: true },
  contactPhone: { type: String, trim: true, default: "" },
  status: { type: String, enum: ["pending_review", "trialing", "active", "suspended", "expired", "cancelled"], default: "trialing", required: true },
  approvalRequired: { type: Boolean, default: false },
  approvedAt: { type: Date, default: null },
  approvedBy: { type: Schema.Types.ObjectId, ref: "User", default: null },
  suspendedAt: { type: Date, default: null },
  suspendedBy: { type: Schema.Types.ObjectId, ref: "User", default: null },
  suspensionReason: { type: String, default: "" },
  defaultLocale: { type: String, enum: ["bn", "en", "bi"], default: "en" },
  currency: { type: String, default: "BDT", immutable: true },
  timezone: { type: String, default: "Asia/Dhaka" },
}, { timestamps: true, versionKey: false });

tenantSchema.index({ slug: 1 }, { unique: true });
tenantSchema.index({ status: 1, createdAt: -1 });

export type TenantDocument = InferSchemaType<typeof tenantSchema>;
export const Tenant = models.Tenant || model("Tenant", tenantSchema);
