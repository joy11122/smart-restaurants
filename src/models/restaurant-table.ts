import { Schema, model, models } from "mongoose";

const restaurantTableSchema = new Schema({
  tenantId: { type: Schema.Types.ObjectId, ref: "Tenant", required: true, index: true },
  branchId: { type: Schema.Types.ObjectId, ref: "Branch", required: true, index: true },
  name: { type: String, required: true, trim: true, maxlength: 40 },
  section: { type: String, trim: true, maxlength: 60, default: "Main" },
  capacity: { type: Number, min: 1, max: 30, default: 4 },
  status: { type: String, enum: ["available", "occupied", "reserved", "inactive"], default: "available", required: true },
  qrToken: { type: String, required: true, unique: true, select: false },
}, { timestamps: true, versionKey: false });

restaurantTableSchema.index({ tenantId: 1, branchId: 1, name: 1 }, { unique: true });
restaurantTableSchema.index({ tenantId: 1, branchId: 1, status: 1 });

export const RestaurantTable = models.RestaurantTable || model("RestaurantTable", restaurantTableSchema);
