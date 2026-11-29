import mongoose, { type ClientSession } from "mongoose";
import { Branch } from "@/models/branch";
import { Membership } from "@/models/membership";
import { Subscription } from "@/models/subscription";
import { Tenant } from "@/models/tenant";
import type { CreateTenantInput } from "@/validations/tenant";

const TRIAL_DAYS = 14;

export async function provisionTenant(input: CreateTenantInput, ownerUserId: string) {
  if (!mongoose.isValidObjectId(ownerUserId)) {
    throw new Error("A valid authenticated owner is required.");
  }

  const session = await mongoose.startSession();
  let tenantId: mongoose.Types.ObjectId | undefined;

  try {
    await session.withTransaction(async () => {
      const existingMembership = await Membership.exists({
        userId: ownerUserId,
        status: "active",
      }).session(session);

      const now = new Date();
      const trialEndsAt = new Date(now.getTime() + TRIAL_DAYS * 24 * 60 * 60 * 1000);

      const [tenant] = await Tenant.create([{
        name: input.restaurantName,
        slug: input.slug,
        businessType: input.businessType,
        contactEmail: input.contactEmail,
        contactPhone: input.contactPhone,
        status: "trialing",
        approvalRequired: false,
        defaultLocale: input.locale,
        currency: "BDT",
        timezone: "Asia/Dhaka",
      }], { session });

      tenantId = tenant._id;

      const [branch] = await Branch.create([{
        tenantId: tenant._id,
        name: input.branchName,
        slug: "main",
        address: input.address,
        city: input.city,
        isDefault: true,
        isActive: true,
      }], { session });

      await Membership.create([{
        tenantId: tenant._id,
        userId: new mongoose.Types.ObjectId(ownerUserId),
        role: "owner",
        branchIds: [branch._id],
        status: "active",
      }], { session });

      await Subscription.create([{
        tenantId: tenant._id,
        planCode: "trial",
        status: "trialing",
        trialStartsAt: now,
        trialEndsAt,
        currentPeriodStartsAt: now,
        currentPeriodEndsAt: trialEndsAt,
      }], { session });

      // Existing memberships are intentionally allowed: one user may own or join multiple tenants.
      void existingMembership;
    });
  } catch (error) {
    throw error;
  } finally {
    await session.endSession();
  }

  if (!tenantId) throw new Error("Restaurant workspace could not be created.");
  return { tenantId: tenantId.toString(), trialDays: TRIAL_DAYS };
}
