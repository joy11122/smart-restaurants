import { NextResponse } from "next/server";
import { auth } from "../../../../../../auth";

import { getAuthorizedTenantMembership } from "@/lib/tenant-access";
import { getTenantUsage } from "@/lib/subscription-access";
import { PLAN_CATALOG } from "@/lib/plan-catalog";
import { getRecentOrderAnalytics } from "@/lib/order-analytics";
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
    const [usage, analytics] = await Promise.all([
      getTenantUsage(tenantId),
      getRecentOrderAnalytics(tenantId),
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
      analytics,
    }, { headers: { "Cache-Control": "no-store, max-age=0" } });
  } catch (error) {
    logServerError("subscription.summary.failed", error, { route: "/api/tenants/:tenantId/subscription", method: "GET" });
    return NextResponse.json({ error: "Unable to load subscription and usage details." }, { status: 500 });
  }
}
