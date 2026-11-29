import { Schema, model, models } from "mongoose";

const paymentGatewayConfigSchema = new Schema({
  tenantId: { type: Schema.Types.ObjectId, ref: "Tenant", required: true, unique: true, index: true },
  provider: { type: String, enum: ["sslcommerz"], default: "sslcommerz", required: true },
  storeIdEncrypted: { type: String, required: true },
  storePasswordEncrypted: { type: String, required: true },
  sandbox: { type: Boolean, default: true },
  enabled: { type: Boolean, default: false },
  configuredBy: { type: Schema.Types.ObjectId, ref: "User", required: true },
}, { timestamps: true, versionKey: false });

export const PaymentGatewayConfig = models.PaymentGatewayConfig || model("PaymentGatewayConfig", paymentGatewayConfigSchema);
