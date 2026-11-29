import { Schema, model, models } from "mongoose";

const membershipSchema = new Schema({
  tenantId: { type: Schema.Types.ObjectId, ref: "Tenant", required: true },
  userId: { type: Schema.Types.ObjectId, ref: "User", required: true },
  role: { type: String, enum: ["owner", "manager", "kitchen", "cashier", "waiter"], required: true },
  branchIds: [{ type: Schema.Types.ObjectId, ref: "Branch" }],
  status: { type: String, enum: ["active", "invited", "revoked"], default: "active" },
}, { timestamps: true, versionKey: false });

membershipSchema.index({ tenantId: 1, userId: 1 }, { unique: true });
membershipSchema.index({ userId: 1, status: 1 });

export const Membership = models.Membership || model("Membership", membershipSchema);
