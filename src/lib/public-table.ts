import { connectToDatabase } from "@/lib/db";
import { Branch } from "@/models/branch";
import { RestaurantTable } from "@/models/restaurant-table";
import { Tenant } from "@/models/tenant";
import { getTenantSubscriptionAccess } from "@/lib/subscription-access";

export async function getPublicTableByToken(token: string) {
  if (!/^[A-Za-z0-9_-]{24,80}$/.test(token)) return null;
  await connectToDatabase();
  const table = await RestaurantTable.findOne({ qrToken: token }).select("+qrToken tenantId branchId name status").lean() as unknown as {
    _id: { toString(): string }; tenantId: { toString(): string }; branchId: { toString(): string }; name: string; status: string;
  } | null;
  if (!table || table.status === "inactive" || table.status === "reserved") return null;
  const [tenant, branch, subscription] = await Promise.all([
    Tenant.findOne({ _id: table.tenantId, status: { $in: ["trialing", "active"] } }).select("name currency").lean() as Promise<{ name: string; currency: string } | null>,
    Branch.findOne({ _id: table.branchId, tenantId: table.tenantId, isActive: true }).select("name timezone serviceChargePercent vatPercent").lean() as Promise<{ name: string; timezone: string; serviceChargePercent: number; vatPercent: number } | null>,
    getTenantSubscriptionAccess(table.tenantId.toString()),
  ]);
  if (!tenant || !branch || !subscription) return null;
  return { table, tenant, branch };
}
