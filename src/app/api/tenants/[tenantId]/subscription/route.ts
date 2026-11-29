import { NextResponse } from "next/server";
import { auth } from "../../../../../../auth";
import { connectToDatabase } from "@/lib/db";
import { getAuthorizedTenantMembership } from "@/lib/tenant-access";
import { getTenantUsage } from "@/lib/subscription-access";
import { PLAN_CATALOG } from "@/lib/plan-catalog";
import { Order } from "@/models/order";
import { logServerError } from "@/lib/server-logger";

export const runtime = "nodejs";

export async function GET(_request: Request, { params }: { params: Promise<{ tenantId: string }> }) {
  const session = await auth();
  if (!session?.user?.id) return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  try {
    const { tenantId } = await params;
    const access = await getAuthorizedTenantMembership(session.user.id, tenantId);
    if (!access) return NextResponse.json({ error: "Workspace access denied." }, { status: 403 });
    if (!["owner", "manager"].includes(access.membership.role)) {
      return NextResponse.json({ error: "Billing and usage access required." }, { status: 403 });
    }
    await connectToDatabase();
    const [usage, analytics] = await Promise.all([
      getTenantUsage(tenantId),
      Order.aggregate([
        { $match: { tenantId: access.tenant._id, createdAt: { $gte: new Date(Date.now() - 30 * 24 * 60 * 60 * 1000) }, status: { $ne: "cancelled" } } },
        { $group: { _id: null, orderCount: { $sum: 1 }, orderValue: { $sum: "$total" } } },
      ]),
    ]);
    const plan = PLAN_CATALOG[access.subscription.planCode];
    return NextResponse.json({
      subscription: {
        planCode: access.subscription.planCode,
        status: access.subscription.status,
        trialEndsAt: access.subscription.trialEndsAt.toISOString(),
      },
      plan,
      usage,
      analytics: analytics[0] ?? { orderCount: 0, orderValue: 0 },
    }, { headers: { "Cache-Control": "no-store, max-age=0" } });
  } catch (error) {
    logServerError("subscription.summary.failed", error, { route: "/api/tenants/:tenantId/subscription", method: "GET" });
    return NextResponse.json({ error: "Unable to load subscription and usage details." }, { status: 500 });
  }
}
