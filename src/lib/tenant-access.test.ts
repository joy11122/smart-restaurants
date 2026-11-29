import mongoose from "mongoose";
import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  connectToDatabase: vi.fn(),
  membershipFindOne: vi.fn(),
  tenantFindOne: vi.fn(),
  subscriptionAccess: vi.fn(),
}));

vi.mock("@/lib/db", () => ({ connectToDatabase: mocks.connectToDatabase }));
vi.mock("@/models/membership", () => ({ Membership: { findOne: mocks.membershipFindOne } }));
vi.mock("@/models/tenant", () => ({ Tenant: { findOne: mocks.tenantFindOne } }));
vi.mock("@/lib/subscription-access", () => ({ getTenantSubscriptionAccess: mocks.subscriptionAccess }));

import { getAuthorizedTenantMembership } from "@/lib/tenant-access";

const userId = "64b000000000000000000001";
const tenantId = "64b000000000000000000002";
const branchId = "64b000000000000000000003";
const otherBranchId = "64b000000000000000000004";

function mockMembership(branchIds: string[] = [branchId]) {
  const membership = {
    role: "waiter",
    branchIds: branchIds.map((id) => new mongoose.Types.ObjectId(id)),
  };
  mocks.membershipFindOne.mockReturnValue({
    lean: vi.fn().mockResolvedValue(membership),
  });
  return membership;
}

function mockTenant(status = "active") {
  const tenant = { _id: new mongoose.Types.ObjectId(tenantId), status };
  mocks.tenantFindOne.mockReturnValue({
    select: vi.fn().mockReturnValue({
      lean: vi.fn().mockResolvedValue(["trialing", "active"].includes(status) ? tenant : null),
    }),
  });
  return tenant;
}

describe("getAuthorizedTenantMembership", () => {
  beforeEach(() => {
    mocks.connectToDatabase.mockResolvedValue(undefined);
    mocks.membershipFindOne.mockReset();
    mocks.tenantFindOne.mockReset();
    mocks.subscriptionAccess.mockReset();
    mocks.subscriptionAccess.mockResolvedValue({ planCode: "trial", status: "trialing", trialEndsAt: new Date("2027-01-01T00:00:00.000Z"), limits: { branches: 1, tables: 10, menuItems: 50, staff: 5 } });
  });

  it("rejects malformed user, tenant, and branch IDs before database access", async () => {
    await expect(getAuthorizedTenantMembership("bad-id", tenantId)).resolves.toBeNull();
    await expect(getAuthorizedTenantMembership(userId, "bad-id")).resolves.toBeNull();
    await expect(getAuthorizedTenantMembership(userId, tenantId, "bad-id")).resolves.toBeNull();
    expect(mocks.connectToDatabase).not.toHaveBeenCalled();
  });

  it("rejects users without an active tenant membership", async () => {
    mocks.membershipFindOne.mockReturnValue({ lean: vi.fn().mockResolvedValue(null) });

    await expect(getAuthorizedTenantMembership(userId, tenantId)).resolves.toBeNull();
    expect(mocks.tenantFindOne).not.toHaveBeenCalled();
  });

  it.each(["suspended", "expired", "cancelled", "pending_review"])(
    "rejects a tenant in %s state",
    async (status) => {
      mockMembership();
      mockTenant(status);

      await expect(getAuthorizedTenantMembership(userId, tenantId)).resolves.toBeNull();
    },
  );

  it("rejects a branch outside the member's assigned branches", async () => {
    mockMembership([branchId]);
    mockTenant();

    await expect(
      getAuthorizedTenantMembership(userId, tenantId, otherBranchId),
    ).resolves.toBeNull();
  });

  it("allows an active member to access an assigned branch", async () => {
    const membership = mockMembership([branchId]);
    const tenant = mockTenant();

    const result = await getAuthorizedTenantMembership(userId, tenantId, branchId);

    expect(result).toEqual({ membership, tenant, subscription: { planCode: "trial", status: "trialing", trialEndsAt: new Date("2027-01-01T00:00:00.000Z"), limits: { branches: 1, tables: 10, menuItems: 50, staff: 5 } } });
    expect(mocks.connectToDatabase).toHaveBeenCalledOnce();
    expect(mocks.membershipFindOne).toHaveBeenCalledWith({
      userId,
      tenantId,
      status: "active",
    });
    expect(mocks.tenantFindOne).toHaveBeenCalledWith({
      _id: tenantId,
      status: { $in: ["trialing", "active"] },
    });
  });

  it("allows an active tenant member to access tenant-level resources", async () => {
    const membership = mockMembership([]);
    const tenant = mockTenant();

    await expect(getAuthorizedTenantMembership(userId, tenantId)).resolves.toEqual({
      membership,
      tenant,
      subscription: { planCode: "trial", status: "trialing", trialEndsAt: new Date("2027-01-01T00:00:00.000Z"), limits: { branches: 1, tables: 10, menuItems: 50, staff: 5 } },
    });
  });
});
