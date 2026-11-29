import { Schema, model, models } from "mongoose";

const checkLineSchema = new Schema({
  orderId: { type: Schema.Types.ObjectId, required: true },
  orderNumber: { type: String, required: true },
  itemId: { type: Schema.Types.ObjectId, required: true },
  name: { type: String, required: true },
  quantity: { type: Number, required: true, min: 1 },
  unitPricePoisha: { type: Number, required: true, min: 0 },
  lineTotalPoisha: { type: Number, required: true, min: 0 },
  modifiers: { type: [String], default: [] },
}, { _id: false });

const paymentSchema = new Schema({
  idempotencyKey: { type: String, required: true, maxlength: 120 },
  method: { type: String, enum: ["cash", "card", "manual", "bkash", "nagad", "rocket"], required: true },
  amountPoisha: { type: Number, required: true, min: 1 },
  receivedPoisha: { type: Number, required: true, min: 1 },
  changePoisha: { type: Number, required: true, min: 0 },
  reference: { type: String, trim: true, maxlength: 120, default: "" },
  recordedBy: { type: Schema.Types.ObjectId, ref: "User", required: true },
  createdAt: { type: Date, default: Date.now, required: true },
});

const billingCheckSchema = new Schema({
  tenantId: { type: Schema.Types.ObjectId, ref: "Tenant", required: true, index: true },
  branchId: { type: Schema.Types.ObjectId, ref: "Branch", required: true, index: true },
  tableId: { type: Schema.Types.ObjectId, ref: "RestaurantTable", required: true },
  tableName: { type: String, required: true, default: "Table" },
  tableSessionId: { type: Schema.Types.ObjectId, ref: "TableSession", required: true },
  orderIds: { type: [Schema.Types.ObjectId], required: true },
  lines: { type: [checkLineSchema], required: true },
  currency: { type: String, required: true, default: "BDT" },
  subtotalPoisha: { type: Number, required: true, min: 0 },
  serviceChargePoisha: { type: Number, required: true, min: 0 },
  vatPoisha: { type: Number, required: true, min: 0 },
  discountType: { type: String, enum: ["none", "fixed", "percent"], default: "none" },
  discountValue: { type: Number, min: 0, default: 0 },
  discountPoisha: { type: Number, required: true, min: 0, default: 0 },
  totalPoisha: { type: Number, required: true, min: 0 },
  paidPoisha: { type: Number, required: true, min: 0, default: 0 },
  status: { type: String, enum: ["open", "paid", "void"], default: "open", required: true },
  payments: { type: [paymentSchema], default: [] },
  createdBy: { type: Schema.Types.ObjectId, ref: "User", required: true },
  paidAt: { type: Date, default: null },
}, { timestamps: true, versionKey: false });

billingCheckSchema.index({ tenantId: 1, branchId: 1, tableSessionId: 1, status: 1 });
billingCheckSchema.index({ tableSessionId: 1 }, { unique: true, partialFilterExpression: { status: "open" } });
billingCheckSchema.index({ tenantId: 1, branchId: 1, createdAt: -1 });

export const BillingCheck = models.BillingCheck || model("BillingCheck", billingCheckSchema);
