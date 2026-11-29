import { Schema, model, models } from "mongoose";

const paymentIntentSchema = new Schema({
  tenantId: { type: Schema.Types.ObjectId, ref: "Tenant", required: true, index: true },
  branchId: { type: Schema.Types.ObjectId, ref: "Branch", required: true, index: true },
  tableSessionId: { type: Schema.Types.ObjectId, ref: "TableSession", required: true, index: true },
  provider: { type: String, enum: ["sslcommerz"], required: true },
  idempotencyKey: { type: String, required: true, maxlength: 100 },
  tranId: { type: String, required: true, unique: true, maxlength: 30 },
  gatewaySessionKey: { type: String, default: "" },
  gatewayUrl: { type: String, default: "" },
  amount: { type: Number, required: true, min: 10, max: 500000 },
  currency: { type: String, enum: ["BDT"], default: "BDT" },
  status: { type: String, enum: ["initiating", "pending", "paid", "failed", "cancelled", "review"], default: "initiating", index: true },
  validationId: { type: String, default: "" },
  bankTransactionId: { type: String, default: "" },
  paymentChannel: { type: String, default: "" },
  processedAt: { type: Date, default: null },
}, { timestamps: true, versionKey: false });

paymentIntentSchema.index({ tenantId: 1, tableSessionId: 1, idempotencyKey: 1 }, { unique: true });
paymentIntentSchema.index({ tenantId: 1, status: 1, createdAt: -1 });

export const PaymentIntent = models.PaymentIntent || model("PaymentIntent", paymentIntentSchema);
