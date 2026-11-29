import { Schema, model, models } from "mongoose";

const selectedModifierSchema = new Schema({
  groupId: { type: String, required: true },
  groupName: { type: String, required: true },
  optionId: { type: String, required: true },
  optionName: { type: String, required: true },
  price: { type: Number, required: true, min: 0 },
}, { _id: false });
const orderLineSchema = new Schema({
  itemId: { type: Schema.Types.ObjectId, ref: "MenuItem", required: true },
  name: { type: String, required: true },
  quantity: { type: Number, required: true, min: 1, max: 20 },
  unitPrice: { type: Number, required: true, min: 0 },
  modifiers: { type: [selectedModifierSchema], default: [] },
  lineTotal: { type: Number, required: true, min: 0 },
  kitchenStation: { type: String, trim: true, maxlength: 40, default: "General" },
  kitchenStatus: { type: String, enum: ["pending", "preparing", "ready"], default: "pending", required: true },
});
const orderSchema = new Schema({
  tenantId: { type: Schema.Types.ObjectId, ref: "Tenant", required: true, index: true },
  branchId: { type: Schema.Types.ObjectId, ref: "Branch", required: true, index: true },
  tableId: { type: Schema.Types.ObjectId, ref: "RestaurantTable", required: true, index: true },
  tableSessionId: { type: Schema.Types.ObjectId, ref: "TableSession", required: true, index: true },
  customerId: { type: Schema.Types.ObjectId, ref: "Customer", default: null, index: true },
  orderNumber: { type: String, required: true },
  idempotencyKey: { type: String, required: true },
  source: { type: String, enum: ["qr"], default: "qr", required: true },
  statusUpdatedAt: { type: Date, default: Date.now },
  status: { type: String, enum: ["pending", "accepted", "preparing", "ready", "served", "cancelled"], default: "pending", required: true },
  items: { type: [orderLineSchema], required: true, validate: (v: unknown[]) => v.length > 0 && v.length <= 50 },
  note: { type: String, trim: true, maxlength: 500, default: "" },
  subtotal: { type: Number, required: true, min: 0 },
  serviceCharge: { type: Number, required: true, min: 0 },
  vat: { type: Number, required: true, min: 0 },
  total: { type: Number, required: true, min: 0 },
  currency: { type: String, default: "BDT", required: true },
}, { timestamps: true, versionKey: false });

orderSchema.index({ tenantId: 1, branchId: 1, tableId: 1, idempotencyKey: 1 }, { unique: true });
orderSchema.index({ tenantId: 1, branchId: 1, status: 1, createdAt: -1 });
orderSchema.index({ tableSessionId: 1, createdAt: 1 });

export const Order = models.Order || model("Order", orderSchema);
