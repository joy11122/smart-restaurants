import { NextResponse } from "next/server";
import mongoose from "mongoose";
import { auth } from "../../../../../../../../../auth";
import { connectToDatabase } from "@/lib/db";
import { getAuthorizedTenantMembership } from "@/lib/tenant-access";
import { Branch } from "@/models/branch";
import { RestaurantTable } from "@/models/restaurant-table";
import { Order } from "@/models/order";
import { TableSession } from "@/models/table-session";
import { BillingCheck } from "@/models/billing-check";
import { calculateBillingTotals } from "@/lib/billing";
import { createBillingCheckSchema } from "@/validations/billing";

type Context = { params: Promise<{ tenantId: string; branchId: string }> };
const BILLING_ROLES = ["owner", "manager", "cashier"];

export async function POST(request: Request, { params }: Context) {
  const session = await auth();
  if (!session?.user?.id) return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  try {
    const { tenantId, branchId } = await params;
    const access = await getAuthorizedTenantMembership(session.user.id, tenantId, branchId);
    if (!access || !BILLING_ROLES.includes(access.membership.role)) return NextResponse.json({ error: "POS access required." }, { status: 403 });
    const parsed = createBillingCheckSchema.safeParse(await request.json() as unknown);
    if (!parsed.success) return NextResponse.json({ error: "Invalid billing request.", issues: parsed.error.flatten() }, { status: 400 });
    const discount = parsed.data.discount ?? { type: "none" as const, value: 0 };
    if (discount.value > 0 && !["owner", "manager"].includes(access.membership.role)) {
      return NextResponse.json({ error: "Only an owner or manager can authorize a discount." }, { status: 403 });
    }
    await connectToDatabase();

    const tableSession = await TableSession.findOne({ _id: parsed.data.sessionId, tenantId, branchId, status: "open" }).lean() as {
      _id: mongoose.Types.ObjectId; tableId: mongoose.Types.ObjectId;
    } | null;
    if (!tableSession) return NextResponse.json({ error: "Open table session not found." }, { status: 404 });

    const existing = await BillingCheck.findOne({ tenantId, branchId, tableSessionId: tableSession._id, status: "open" }).lean();
    if (existing) return NextResponse.json({ check: existing }, { status: 200 });

    const [branch, table, allOrders, paidChecks] = await Promise.all([
      Branch.findOne({ _id: branchId, tenantId, isActive: true }).select("serviceChargePercent vatPercent").lean() as Promise<{ serviceChargePercent?: number; vatPercent?: number } | null>,
      RestaurantTable.findOne({ _id: tableSession.tableId, tenantId, branchId }).select("name").lean() as Promise<{ name: string } | null>,
      Order.find({ tenantId, branchId, tableSessionId: tableSession._id, status: { $ne: "cancelled" } }).sort({ createdAt: 1 }).lean(),
      BillingCheck.find({ tenantId, branchId, tableSessionId: tableSession._id, status: "paid" }).select("orderIds").lean() as Promise<Array<{ orderIds: mongoose.Types.ObjectId[] }>>,
    ]);
    if (!branch || !table) return NextResponse.json({ error: "Branch or table not found." }, { status: 404 });
    const billedOrderIds = new Set(paidChecks.flatMap((check) => check.orderIds.map((id) => id.toString())));
    const orders = allOrders.filter((order) => !billedOrderIds.has(order._id.toString()));
    if (!orders.length) {
      const latestPaid = await BillingCheck.findOne({ tenantId, branchId, tableSessionId: tableSession._id, status: "paid" }).sort({ createdAt: -1 }).lean();
      if (latestPaid) return NextResponse.json({ check: latestPaid }, { status: 200 });
      return NextResponse.json({ error: "This table session has no billable orders." }, { status: 409 });
    }

    const lines = orders.flatMap((order) => order.items.map((item) => ({
      orderId: order._id,
      orderNumber: order.orderNumber,
      itemId: item.itemId,
      name: item.name,
      quantity: item.quantity,
      unitPricePoisha: Math.round(item.unitPrice * 100),
      lineTotalPoisha: Math.round(item.lineTotal * 100),
      modifiers: item.modifiers.map((modifier) => modifier.optionName),
    })));
    const subtotalPoisha = lines.reduce((sum, line) => sum + line.lineTotalPoisha, 0);
    const totals = calculateBillingTotals({
      subtotalPoisha,
      serviceChargePercent: branch.serviceChargePercent ?? 0,
      vatPercent: branch.vatPercent ?? 0,
      discount,
    });
    const check = await BillingCheck.findOneAndUpdate(
      { tenantId, branchId, tableSessionId: tableSession._id, status: "open" },
      { $setOnInsert: {
        tenantId, branchId, tableId: tableSession.tableId, tableName: table.name, tableSessionId: tableSession._id,
        orderIds: orders.map((order) => order._id), lines, currency: orders[0].currency ?? "BDT",
        ...totals, discountType: discount.type, discountValue: discount.value,
        status: totals.totalPoisha === 0 ? "paid" : "open", paidAt: totals.totalPoisha === 0 ? new Date() : null, payments: [], createdBy: new mongoose.Types.ObjectId(session.user.id),
      } },
      { upsert: true, new: true, setDefaultsOnInsert: true, runValidators: true },
    );
    return NextResponse.json({ check }, { status: 201 });
  } catch (error) {
    if (error instanceof Error && error.message.includes("E11000")) {
      return NextResponse.json({ error: "A bill is already open for this table. Refresh and try again." }, { status: 409 });
    }
    console.error("Billing check creation failed:", error);
    return NextResponse.json({ error: "Unable to create the table bill." }, { status: 500 });
  }
}
