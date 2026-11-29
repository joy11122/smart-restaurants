import { NextResponse } from "next/server";
import mongoose from "mongoose";
import { auth } from "../../../../../../../../../../auth";
import { connectToDatabase } from "@/lib/db";
import { getAuthorizedTenantMembership } from "@/lib/tenant-access";
import { Order } from "@/models/order";
import { updateOrderStatusSchema } from "@/validations/order-management";

type Context = { params: Promise<{ tenantId: string; branchId: string; orderId: string }> };
type OrderStatus = "pending" | "accepted" | "preparing" | "ready" | "served" | "cancelled";

const transitions: Record<string, Partial<Record<OrderStatus, OrderStatus[]>>> = {
  owner: { pending: ["accepted", "cancelled"], accepted: ["preparing", "cancelled"], preparing: ["ready"], ready: ["served"] },
  manager: { pending: ["accepted", "cancelled"], accepted: ["preparing", "cancelled"], preparing: ["ready"], ready: ["served"] },
  kitchen: { accepted: ["preparing"], preparing: ["ready"] },
  waiter: { pending: ["accepted"], ready: ["served"] },
};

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
    const current = await Order.findOne({ _id: orderId, tenantId, branchId }).select("status").lean() as { status: OrderStatus } | null;
    if (!current) return NextResponse.json({ error: "Order not found." }, { status: 404 });
    const allowed = transitions[access.membership.role]?.[current.status] ?? [];
    if (!allowed.includes(parsed.data.status)) return NextResponse.json({ error: "Your role cannot make this order status change." }, { status: 403 });
    const order = await Order.findOneAndUpdate(
      { _id: orderId, tenantId, branchId, status: current.status },
      { $set: { status: parsed.data.status } },
      { new: true, runValidators: true },
    ).lean();
    if (!order) return NextResponse.json({ error: "This order changed just now. Refresh and try again." }, { status: 409 });
    return NextResponse.json({ order });
  } catch (error) {
    console.error("Order status update failed:", error);
    return NextResponse.json({ error: "Unable to update order status." }, { status: 500 });
  }
}
