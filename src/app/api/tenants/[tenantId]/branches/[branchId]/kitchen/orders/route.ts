import { NextResponse } from "next/server";
import mongoose from "mongoose";
import { auth } from "../../../../../../../../../auth";
import { connectToDatabase } from "@/lib/db";
import { getAuthorizedTenantMembership } from "@/lib/tenant-access";
import { Order } from "@/models/order";
import { RestaurantTable } from "@/models/restaurant-table";
import { canAccessKitchenDisplay } from "@/lib/kitchen-queue";
import { logServerError } from "@/lib/server-logger";

type Context = { params: Promise<{ tenantId: string; branchId: string }> };

export async function GET(_request: Request, { params }: Context) {
  const session = await auth();
  if (!session?.user?.id) return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  try {
    const { tenantId, branchId } = await params;
    const access = await getAuthorizedTenantMembership(session.user.id, tenantId, branchId);
    if (!access) return NextResponse.json({ error: "Branch access denied." }, { status: 403 });
    if (!canAccessKitchenDisplay(access.membership.role)) return NextResponse.json({ error: "Kitchen display access required." }, { status: 403 });

    await connectToDatabase();
    const orders = await Order.find({
      tenantId,
      branchId,
      status: { $in: ["pending", "accepted", "preparing"] },
    }).sort({ createdAt: 1 }).limit(100).lean() as unknown as Array<{
      _id: mongoose.Types.ObjectId;
      orderNumber: string;
      tableId: mongoose.Types.ObjectId;
      status: "pending" | "accepted" | "preparing";
      items: Array<{ _id?: mongoose.Types.ObjectId; name: string; quantity: number; modifiers: Array<{ optionName: string }>; kitchenStation?: string; kitchenStatus?: "pending" | "preparing" | "ready" }>;
      note: string;
      createdAt: Date;
      statusUpdatedAt?: Date;
    }>;

    const tableIds = [...new Set(orders.map((order) => order.tableId.toString()))].map((id) => new mongoose.Types.ObjectId(id));
    const tables = await RestaurantTable.find({ _id: { $in: tableIds }, tenantId, branchId }).select("name").lean() as unknown as Array<{ _id: mongoose.Types.ObjectId; name: string }>;
    const tableNames = new Map(tables.map((table) => [table._id.toString(), table.name]));

    return NextResponse.json({
      orders: orders.map((order) => ({
        id: order._id.toString(),
        orderNumber: order.orderNumber,
        tableName: tableNames.get(order.tableId.toString()) ?? "Table",
        status: order.status,
        items: order.items.map((item) => ({
          id: item._id?.toString() ?? "",
          name: item.name,
          station: item.kitchenStation ?? "General",
          kitchenStatus: item.kitchenStatus ?? "pending",
          quantity: item.quantity,
          modifiers: item.modifiers.map((modifier) => modifier.optionName),
        })),
        note: order.note ?? "",
        createdAt: order.createdAt.toISOString(),
        statusUpdatedAt: (order.statusUpdatedAt ?? order.createdAt).toISOString(),
      })),
      serverTime: new Date().toISOString(),
    }, { headers: { "Cache-Control": "no-store, max-age=0" } });
  } catch (error) {
    logServerError("kitchen.queue.load.failed", error, { route: "/api/tenants/:tenantId/branches/:branchId/kitchen/orders", method: "GET" });
    return NextResponse.json({ error: "Unable to load the kitchen queue." }, { status: 500 });
  }
}
