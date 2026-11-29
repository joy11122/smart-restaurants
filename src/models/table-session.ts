import { Schema, model, models } from "mongoose";

const tableSessionSchema = new Schema({
  tenantId: { type: Schema.Types.ObjectId, ref: "Tenant", required: true, index: true },
  branchId: { type: Schema.Types.ObjectId, ref: "Branch", required: true, index: true },
  tableId: { type: Schema.Types.ObjectId, ref: "RestaurantTable", required: true, index: true },
  status: { type: String, enum: ["open", "closed"], default: "open", required: true },
  openedAt: { type: Date, default: Date.now, required: true },
  closedAt: { type: Date, default: null },
}, { timestamps: true, versionKey: false });

tableSessionSchema.index({ tableId: 1 }, { unique: true, partialFilterExpression: { status: "open" } });
tableSessionSchema.index({ tenantId: 1, branchId: 1, status: 1, openedAt: -1 });

export const TableSession = models.TableSession || model("TableSession", tableSessionSchema);
