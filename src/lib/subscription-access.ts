import mongoose from "mongoose";
import { connectToDatabase } from "@/lib/db";
import { Branch } from "@/models/branch";
import { MenuItem } from "@/models/menu-item";
import { Membership } from "@/models/membership";
import { RestaurantTable } from "@/models/restaurant-table";
import { Subscription } from "@/models/subscription";
import { Tenant } from "@/models/tenant";
import { getPlanLimits, type PlanCode } from "@/lib/plan-catalog";

export type TenantSubscriptionAccess = {
  planCode: PlanCode;
  status: "trialing" | "active";
  trialEndsAt: Date;
  limits: ReturnType<typeof getPlanLimits>;
};

export async function getTenantSubscriptionAccess(tenantId: string): Promise<TenantSubscriptionAccess | null> {
  if (!mongoose.isValidObjectId(tenantId)) return null;
  await connectToDatabase();
  const subscription = await Subscription.findOne({ tenantId }).lean() as {
    _id: mongoose.Types.ObjectId;
    planCode: PlanCode;
    status: string;
    trialEndsAt: Date;
  } | null;
  if (!subscription) return null;

  if (subscription.status === "trialing" && subscription.trialEndsAt.getTime() <= Date.now()) {
    await Promise.all([
      Subscription.updateOne(
        { _id: subscription._id, status: "trialing", trialEndsAt: { $lte: new Date() } },
        { $set: { status: "expired" } },
      ),
      Tenant.updateOne(
        { _id: tenantId, status: "trialing" },
        { $set: { status: "expired" } },
      ),
    ]);
    return null;
  }

  if (subscription.status !== "trialing" && subscription.status !== "active") return null;
  return {
    planCode: subscription.planCode,
    status: subscription.status,
    trialEndsAt: subscription.trialEndsAt,
    limits: getPlanLimits(subscription.planCode),
  };
}

export async function getTenantUsage(tenantId: string) {
  if (!mongoose.isValidObjectId(tenantId)) throw new Error("Invalid tenant ID.");
  await connectToDatabase();
  const [branches, tables, menuItems, staff] = await Promise.all([
    Branch.countDocuments({ tenantId }),
    RestaurantTable.countDocuments({ tenantId }),
    MenuItem.countDocuments({ tenantId }),
    Membership.countDocuments({ tenantId, status: "active" }),
  ]);
  return { branches, tables, menuItems, staff };
}

export async function createBranchWithinPlan(
  tenantId: string,
  ownerUserId: string,
  input: { name: string; slug: string; address: string; city: string; phone?: string },
) {
  if (!mongoose.isValidObjectId(tenantId) || !mongoose.isValidObjectId(ownerUserId)) {
    throw new Error("Invalid workspace or owner.");
  }
  await connectToDatabase();
  const session = await mongoose.startSession();
  let createdBranch: unknown;

  try {
    await session.withTransaction(async () => {
      const subscription = await Subscription.findOne({ tenantId }).session(session);
      if (!subscription) throw new Error("A subscription is required to create branches.");
      const now = new Date();
      if (subscription.status === "trialing" && subscription.trialEndsAt.getTime() <= now.getTime()) {
        await Subscription.updateOne({ _id: subscription._id }, { $set: { status: "expired" } }, { session });
        await Tenant.updateOne({ _id: tenantId, status: "trialing" }, { $set: { status: "expired" } }, { session });
        throw new Error("Your trial has expired. Choose a plan to continue.");
      }
      if (subscription.status !== "trialing" && subscription.status !== "active") {
        throw new Error("Your subscription is not active. Choose a plan to continue.");
      }

      const limits = getPlanLimits(subscription.planCode);
      const lock = await Subscription.updateOne(
        { _id: subscription._id, entitlementVersion: subscription.entitlementVersion ?? 0 },
        { $inc: { entitlementVersion: 1 } },
        { session },
      );
      if (lock.modifiedCount !== 1) throw new Error("Plan usage changed. Please retry.");

      const branchCount = await Branch.countDocuments({ tenantId }).session(session);
      if (branchCount >= limits.branches) {
        throw new Error(`Your ${subscription.planCode} plan allows up to ${limits.branches} branch(es). Upgrade to add another branch.`);
      }

      const [branch] = await Branch.create([{
        ...input,
        tenantId: new mongoose.Types.ObjectId(tenantId),
        isDefault: false,
        isActive: true,
      }], { session });
      await Membership.updateOne(
        { tenantId, userId: ownerUserId, role: "owner", status: "active" },
        { $addToSet: { branchIds: branch._id } },
        { session },
      );
      createdBranch = branch.toObject();
    });
  } finally {
    await session.endSession();
  }

  if (!createdBranch) throw new Error("Branch could not be created.");
  return createdBranch;
}
