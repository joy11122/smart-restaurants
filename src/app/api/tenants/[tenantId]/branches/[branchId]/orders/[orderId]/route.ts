import { NextResponse } from "next/server";
import mongoose from "mongoose";
import { auth } from "../../../../../../../../../auth";
import { connectToDatabase } from "@/lib/db";
import { getAuthorizedTenantMembership } from "@/lib/tenant-access";
import { Order } from "@/models/order";
import { updateOrderStatusSchema } from "@/validations/order-management";
import { canTransitionOrder, type OrderStatus } from "@/lib/order-workflow";
import { canMarkKitchenOrderReady } from "@/lib/kitchen-stations";
import { logServerError } from "@/lib/server-logger";

type Context = { params: Promise<{ tenantId: string; branchId: string; orderId: string }> };

export async function PATCH(request: Request, { params }: Context) {
  const session = await auth();
  if (!session?.user?.id) return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  try {
    const { tenantId, branchId, orderId } = await params;
    if (!mongoose.isValidObjectId(orderId)) return NextResponse.json({ error: "Invalid order." }, { status: 400 });
    const access = await getAuthorizedTenantMembership(session.user.id, tenantId, branchId);
    if (!access) return NextResponse.json({ error: "Branch access denied." }, { status: 403 });
    const parsed = updateOrderStatusSchema.safeParse(await request.json() as unknown);
    if (!parsed.success) return NextResponse.json({ error: "Choose a valid order status.", issues: parsed.error.flatten() }, { status: 400 });
    await connectToDatabase();
    const current = await Order.findOne({ _id: orderId, tenantId, branchId }).select("status items.kitchenStatus").lean() as { status: OrderStatus; items: Array<{ kitchenStatus?: string }> } | null;
    if (!current) return NextResponse.json({ error: "Order not found." }, { status: 404 });
    if (!canTransitionOrder(access.membership.role, current.status, parsed.data.status)) return NextResponse.json({ error: "Your role cannot make this order status change." }, { status: 403 });
    if (parsed.data.status === "ready" && !canMarkKitchenOrderReady(current.items)) return NextResponse.json({ error: "Every kitchen item must be marked ready before completing this order." }, { status: 409 });
    const order = await Order.findOneAndUpdate(
      { _id: orderId, tenantId, branchId, status: current.status },
      { $set: { status: parsed.data.status, statusUpdatedAt: new Date() } },
      { new: true, runValidators: true },
    ).lean();
    if (!order) return NextResponse.json({ error: "This order changed just now. Refresh and try again." }, { status: 409 });
    return NextResponse.json({ order });
  } catch (error) {
    logServerError("orders.status.update.failed", error, { route: "/api/tenants/:tenantId/branches/:branchId/orders/:orderId", method: "PATCH" });
    return NextResponse.json({ error: "Unable to update order status." }, { status: 500 });
  }
}
