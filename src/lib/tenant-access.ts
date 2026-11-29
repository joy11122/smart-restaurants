import mongoose from "mongoose";
import { connectToDatabase } from "@/lib/db";
import { Membership } from "@/models/membership";
import { Tenant } from "@/models/tenant";

export async function getAuthorizedTenantMembership(userId: string, tenantId: string, branchId?: string) {
  if (!mongoose.isValidObjectId(userId) || !mongoose.isValidObjectId(tenantId) || (branchId && !mongoose.isValidObjectId(branchId))) return null;
  await connectToDatabase();
  const membership = await Membership.findOne({ userId, tenantId, status: "active" }).lean() as unknown as { branchIds: Array<{ toString(): string }>; role: string } | null;
  if (!membership) return null;
  const tenant = await Tenant.findOne({ _id: tenantId, status: { $in: ["trialing", "active"] } }).select("_id status").lean() as unknown as { _id: string; status: string } | null;
  if (!tenant) return null;
  if (branchId && !membership.branchIds.some((id) => id.toString() === branchId)) return null;
  return { membership, tenant };
}
