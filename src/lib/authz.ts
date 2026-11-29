import { connectToDatabase } from "@/lib/db";
import { Membership } from "@/models/membership";
import { Tenant } from "@/models/tenant";
import { User } from "@/models/user";
export async function getActiveMemberships(userId: string) {
  await connectToDatabase();
  return Membership.find({ userId, status: "active" }).populate({ path: "tenantId", model: Tenant, select: "name slug status" }).lean();
}
export async function isPlatformAdmin(userId: string) {
  await connectToDatabase();
  const user = await User.findById(userId).select("platformRole").lean() as unknown as { platformRole?: string } | null;
  return user?.platformRole === "admin";
}
