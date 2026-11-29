import { Schema, model, models } from "mongoose";

const auditLogSchema = new Schema({
  tenantId: { type: Schema.Types.ObjectId, ref: "Tenant", default: null, index: true },
  actorUserId: { type: Schema.Types.ObjectId, ref: "User", required: true, index: true },
  action: { type: String, required: true, maxlength: 100 },
  targetType: { type: String, required: true, maxlength: 80 },
  targetId: { type: String, required: true, maxlength: 100 },
  reason: { type: String, default: "", maxlength: 500 },
  metadata: { type: Schema.Types.Mixed, default: {} },
}, { timestamps: true, versionKey: false });
auditLogSchema.index({ createdAt: -1 });
export const AuditLog = models.AuditLog || model("AuditLog", auditLogSchema);
