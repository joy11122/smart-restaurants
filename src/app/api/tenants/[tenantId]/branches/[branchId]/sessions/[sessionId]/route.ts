import { NextResponse } from "next/server";
import mongoose from "mongoose";
import { auth } from "../../../../../../../../../auth";
import { connectToDatabase } from "@/lib/db";
import { getAuthorizedTenantMembership } from "@/lib/tenant-access";
import { Order } from "@/models/order";
import { TableSession } from "@/models/table-session";
import { RestaurantTable } from "@/models/restaurant-table";
import { BillingCheck } from "@/models/billing-check";

type Context = { params: Promise<{ tenantId: string; branchId: string; sessionId: string }> };

export async function PATCH(_request: Request, { params }: Context) {
  const session = await auth();
  if (!session?.user?.id) return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  try {
    const { tenantId, branchId, sessionId } = await params;
    if (!mongoose.isValidObjectId(sessionId)) return NextResponse.json({ error: "Invalid table session." }, { status: 400 });
    const access = await getAuthorizedTenantMembership(session.user.id, tenantId, branchId);
    if (!access || !["owner", "manager", "cashier"].includes(access.membership.role)) {
      return NextResponse.json({ error: "Session management access required." }, { status: 403 });
    }
    await connectToDatabase();
    const tableSession = await TableSession.findOne({ _id: sessionId, tenantId, branchId, status: "open" }).lean() as { _id: mongoose.Types.ObjectId; tableId: mongoose.Types.ObjectId } | null;
    if (!tableSession) return NextResponse.json({ error: "Open table session not found." }, { status: 404 });

    const [unfinished, orders, paidChecks, openCheck] = await Promise.all([
      Order.countDocuments({ tenantId, branchId, tableSessionId: sessionId, status: { $nin: ["served", "cancelled"] } }),
      Order.find({ tenantId, branchId, tableSessionId: sessionId, status: { $ne: "cancelled" } }).select("_id").lean() as Promise<Array<{ _id: mongoose.Types.ObjectId }>>,
      BillingCheck.find({ tenantId, branchId, tableSessionId: sessionId, status: "paid" }).select("orderIds").lean() as Promise<Array<{ orderIds: mongoose.Types.ObjectId[] }>>,
      BillingCheck.exists({ tenantId, branchId, tableSessionId: sessionId, status: "open" }),
    ]);
    if (unfinished > 0) return NextResponse.json({ error: "Serve or cancel every order before closing this table session." }, { status: 409 });
    if (openCheck) return NextResponse.json({ error: "Settle the outstanding bill before closing this table session." }, { status: 409 });
    const paidOrderIds = new Set(paidChecks.flatMap((check) => check.orderIds.map((id) => id.toString())));
    if (orders.some((order) => !paidOrderIds.has(order._id.toString()))) {
      return NextResponse.json({ error: "Create and fully settle a bill for every served order before closing this table session." }, { status: 409 });
    }

    const closed = await TableSession.findOneAndUpdate(
      { _id: sessionId, tenantId, branchId, status: "open" },
      { $set: { status: "closed", closedAt: new Date() } },
      { new: true, runValidators: true },
    );
    if (!closed) return NextResponse.json({ error: "This table session was already closed. Refresh the page." }, { status: 409 });
    await RestaurantTable.updateOne({ _id: tableSession.tableId, tenantId, branchId, status: "occupied" }, { $set: { status: "available" } });
    return NextResponse.json({ success: true, sessionId });
  } catch (error) {
    console.error("Table session closure failed:", error);
    return NextResponse.json({ error: "Unable to close table session." }, { status: 500 });
  }
}
