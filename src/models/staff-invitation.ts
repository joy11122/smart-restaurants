import { Schema, model, models } from "mongoose";

const staffInvitationSchema = new Schema({
  tenantId: { type: Schema.Types.ObjectId, ref: "Tenant", required: true, index: true },
  email: { type: String, required: true, lowercase: true, trim: true, maxlength: 254 },
  role: { type: String, enum: ["manager", "kitchen", "cashier", "waiter"], required: true },
  branchIds: [{ type: Schema.Types.ObjectId, ref: "Branch" }],
  invitedBy: { type: Schema.Types.ObjectId, ref: "User", required: true },
  tokenHash: { type: String, required: true, unique: true },
  expiresAt: { type: Date, required: true },
}, { timestamps: true, versionKey: false });
staffInvitationSchema.index({ tenantId: 1, email: 1 });
staffInvitationSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });
export const StaffInvitation = models.StaffInvitation || model("StaffInvitation", staffInvitationSchema);
