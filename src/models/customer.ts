import { Schema, model, models } from "mongoose";

const customerSchema = new Schema({
  tenantId: { type: Schema.Types.ObjectId, ref: "Tenant", required: true, index: true },
  name: { type: String, trim: true, maxlength: 120, default: "" },
  phone: { type: String, trim: true, maxlength: 24, default: null },
  email: { type: String, lowercase: true, trim: true, maxlength: 254, default: null },
  marketingConsent: { type: Boolean, default: false, required: true },
  marketingConsentAt: { type: Date, default: null },
  firstSeenAt: { type: Date, default: Date.now, required: true },
  lastSeenAt: { type: Date, default: Date.now, required: true },
  orderCount: { type: Number, min: 0, default: 0, required: true },
  lifetimeOrderValue: { type: Number, min: 0, default: 0, required: true },
}, { timestamps: true, versionKey: false });

customerSchema.index({ tenantId: 1, phone: 1 }, { unique: true, partialFilterExpression: { phone: { $type: "string" } } });
customerSchema.index({ tenantId: 1, email: 1 }, { unique: true, partialFilterExpression: { email: { $type: "string" } } });
customerSchema.index({ tenantId: 1, lastSeenAt: -1 });

export const Customer = models.Customer || model("Customer", customerSchema);
