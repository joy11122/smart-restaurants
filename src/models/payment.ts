import { Schema, model, models } from "mongoose";

const paymentSchema = new Schema({
  tenantId: { type: Schema.Types.ObjectId, ref: "Tenant", required: true, index: true },
  branchId: { type: Schema.Types.ObjectId, ref: "Branch", required: true, index: true },
  tableSessionId: { type: Schema.Types.ObjectId, ref: "TableSession", required: true, index: true },
  idempotencyKey: { type: String, required: true, trim: true, maxlength: 100 },
  method: { type: String, enum: ["cash", "card", "mobile_money", "bank_transfer", "other", "online"], required: true },
  amount: { type: Number, required: true, min: 0.01 },
  cashReceived: { type: Number, min: 0, default: null },
  change: { type: Number, min: 0, default: 0 },
  reference: { type: String, trim: true, maxlength: 100, default: "" },
  provider: { type: String, enum: ["sslcommerz"], default: null },
  receivedBy: { type: Schema.Types.ObjectId, ref: "User", default: null },
  receivedAt: { type: Date, default: Date.now, required: true },
}, { timestamps: true, versionKey: false });

paymentSchema.index({ tableSessionId: 1, idempotencyKey: 1 }, { unique: true });
paymentSchema.index({ tenantId: 1, branchId: 1, receivedAt: -1 });

export const Payment = models.Payment || model("Payment", paymentSchema);
