import { NextResponse } from "next/server";
import { auth } from "../../../../../../../../auth";
import { connectToDatabase } from "@/lib/db";
import { getAuthorizedTenantMembership } from "@/lib/tenant-access";
import { logServerError } from "@/lib/server-logger";
import { Order } from "@/models/order";

type Context = { params: Promise<{ tenantId: string; branchId: string }> };

export async function GET(_request: Request, { params }: Context) {
  const session = await auth();
  if (!session?.user?.id) return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  try {
    const { tenantId, branchId } = await params;
    const access = await getAuthorizedTenantMembership(session.user.id, tenantId, branchId);
    if (!access) return NextResponse.json({ error: "Branch access denied." }, { status: 403 });
    await connectToDatabase();
    const orders = await Order.find({ tenantId, branchId }).sort({ createdAt: -1 }).limit(100).lean();
    return NextResponse.json({ orders });
  } catch (error) {
    logServerError("orders.list.failed", error, {
      route: "/api/tenants/:tenantId/branches/:branchId/orders",
      method: "GET",
    });
    return NextResponse.json({ error: "Unable to load branch orders." }, { status: 500 });
  }
}
