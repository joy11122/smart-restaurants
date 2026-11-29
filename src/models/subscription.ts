import { Schema, model, models } from "mongoose";

const subscriptionSchema = new Schema({
  tenantId: { type: Schema.Types.ObjectId, ref: "Tenant", required: true },
  planCode: { type: String, enum: ["trial", "starter", "pro", "multi_branch"], default: "trial", required: true },
  status: { type: String, enum: ["trialing", "active", "past_due", "expired", "cancelled"], default: "trialing", required: true },
  trialStartsAt: { type: Date, required: true },
  trialEndsAt: { type: Date, required: true },
  currentPeriodStartsAt: { type: Date, required: true },
  currentPeriodEndsAt: { type: Date, required: true },
  cancelledAt: { type: Date, default: null },
  entitlementVersion: { type: Number, default: 0, min: 0 },
}, { timestamps: true, versionKey: false });

subscriptionSchema.index({ tenantId: 1 }, { unique: true });
subscriptionSchema.index({ status: 1, trialEndsAt: 1 });

export const Subscription = models.Subscription || model("Subscription", subscriptionSchema);
