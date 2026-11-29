import mongoose from "mongoose";
import { Tenant } from "@/models/tenant";

export async function approveTenant(tenantId: string, adminUserId: string) {
  if (!mongoose.isValidObjectId(tenantId) || !mongoose.isValidObjectId(adminUserId)) {
    throw new Error("Invalid tenant or administrator ID.");
  }
  const tenant = await Tenant.findOneAndUpdate(
    { _id: tenantId, status: { $in: ["pending_review", "trialing"] } },
    { $set: { status: "active", approvedAt: new Date(), approvedBy: adminUserId, approvalRequired: false } },
    { new: true, runValidators: true },
  );
  if (!tenant) throw new Error("Tenant not found or cannot be approved in its current state.");
  return tenant;
}

export async function suspendTenant(tenantId: string, adminUserId: string, reason: string) {
  if (!mongoose.isValidObjectId(tenantId) || !mongoose.isValidObjectId(adminUserId)) {
    throw new Error("Invalid tenant or administrator ID.");
  }
  const tenant = await Tenant.findByIdAndUpdate(
    tenantId,
    { $set: { status: "suspended", suspendedAt: new Date(), suspendedBy: adminUserId, suspensionReason: reason } },
    { new: true, runValidators: true },
  );
  if (!tenant) throw new Error("Tenant not found.");
  return tenant;
}

export async function reactivateTenant(tenantId: string) {
  if (!mongoose.isValidObjectId(tenantId)) throw new Error("Invalid tenant ID.");
  const tenant = await Tenant.findOneAndUpdate(
    { _id: tenantId, status: "suspended" },
    { $set: { status: "trialing", suspendedAt: null, suspendedBy: null, suspensionReason: "" } },
    { new: true, runValidators: true },
  );
  if (!tenant) throw new Error("Tenant not found or is not suspended.");
  return tenant;
}
