import { Schema, model, models } from "mongoose";

const tableSessionSchema = new Schema({
  tenantId: { type: Schema.Types.ObjectId, ref: "Tenant", required: true, index: true },
  branchId: { type: Schema.Types.ObjectId, ref: "Branch", required: true, index: true },
  tableId: { type: Schema.Types.ObjectId, ref: "RestaurantTable", required: true },
  status: { type: String, enum: ["open", "closed"], default: "open", required: true },
  discountType: { type: String, enum: ["none", "fixed", "percent"], default: "none" },
  discountValue: { type: Number, min: 0, default: 0 },
  discountAmount: { type: Number, min: 0, default: 0 },
  discountReason: { type: String, trim: true, maxlength: 160, default: "" },
  discountAppliedBy: { type: Schema.Types.ObjectId, ref: "User", default: null },
  discountUpdatedAt: { type: Date, default: null },
  billSubtotal: { type: Number, min: 0, default: 0 },
  billServiceCharge: { type: Number, min: 0, default: 0 },
  billVat: { type: Number, min: 0, default: 0 },
  billTotal: { type: Number, min: 0, default: 0 },
  settledAmount: { type: Number, min: 0, default: 0 },
  paymentStatus: { type: String, enum: ["open", "partial", "paid"], default: "open" },
  posVersion: { type: Number, min: 0, default: 0 },
  openedAt: { type: Date, default: Date.now, required: true },
  closedAt: { type: Date, default: null },
}, { timestamps: true, versionKey: false });

tableSessionSchema.index({ tableId: 1 }, { unique: true, partialFilterExpression: { status: "open" } });
tableSessionSchema.index({ tenantId: 1, branchId: 1, status: 1, openedAt: -1 });

export const TableSession = models.TableSession || model("TableSession", tableSessionSchema);
