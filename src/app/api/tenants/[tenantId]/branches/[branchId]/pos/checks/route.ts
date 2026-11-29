import { NextResponse } from "next/server";
import mongoose from "mongoose";
import { auth } from "../../../../../../../../../auth";
import { connectToDatabase } from "@/lib/db";
import { getAuthorizedTenantMembership } from "@/lib/tenant-access";
import { Branch } from "@/models/branch";
import { Order } from "@/models/order";
import { Payment } from "@/models/payment";
import { RestaurantTable } from "@/models/restaurant-table";
import { TableSession } from "@/models/table-session";
import { calculateCheckTotals, getPaymentStatus } from "@/lib/pos-billing";
import { logServerError } from "@/lib/server-logger";

type Context = { params: Promise<{ tenantId: string; branchId: string }> };
type PosOrder = { _id: mongoose.Types.ObjectId; tableSessionId: mongoose.Types.ObjectId; orderNumber: string; status: string; items: Array<{ name: string; quantity: number; lineTotal: number; modifiers: Array<{ optionName: string }> }>; note: string; subtotal: number; serviceCharge: number; vat: number; total: number; currency: string; createdAt: Date };
type PosPayment = { _id: mongoose.Types.ObjectId; tableSessionId: mongoose.Types.ObjectId; method: string; amount: number; cashReceived?: number | null; change: number; reference: string; receivedAt: Date };

export async function GET(_request: Request, { params }: Context) {
  const session = await auth();
  if (!session?.user?.id) return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  try {
    const { tenantId, branchId } = await params;
    if (!mongoose.isValidObjectId(tenantId) || !mongoose.isValidObjectId(branchId)) return NextResponse.json({ error: "Invalid branch reference." }, { status: 400 });
    const access = await getAuthorizedTenantMembership(session.user.id, tenantId, branchId);
    if (!access || !["owner", "manager", "cashier"].includes(access.membership.role)) return NextResponse.json({ error: "POS access required." }, { status: 403 });
    await connectToDatabase();
    const branch = await Branch.findOne({ _id: branchId, tenantId, isActive: true })
      .select("name address city phone receiptFooter serviceChargePercent vatPercent").lean() as unknown as {
        name: string; address: string; city: string; phone: string; receiptFooter: string;
        serviceChargePercent: number; vatPercent: number;
      } | null;
    const sessions = await TableSession.find({ tenantId, branchId, status: "open" }).sort({ openedAt: 1 }).lean() as unknown as Array<{
      _id: mongoose.Types.ObjectId; tableId: mongoose.Types.ObjectId; openedAt: Date;
      discountType?: "none" | "fixed" | "percent"; discountValue?: number; discountAmount?: number;
      discountReason?: string; billTotal?: number; billServiceCharge?: number; billVat?: number;
      settledAmount?: number; posVersion?: number;
    }>;
    if (!branch) return NextResponse.json({ error: "Active branch not found." }, { status: 404 });
    const sessionIds = sessions.map((item) => item._id);
    const [orders, payments, tables] = await Promise.all([
      Order.find({ tenantId, branchId, tableSessionId: { $in: sessionIds }, status: { $ne: "cancelled" } }).sort({ createdAt: 1 }).lean() as unknown as PosOrder[],
      Payment.find({ tenantId, branchId, tableSessionId: { $in: sessionIds } }).sort({ receivedAt: 1 }).lean() as unknown as PosPayment[],
      RestaurantTable.find({ tenantId, branchId, _id: { $in: sessions.map((item) => item.tableId) } }).select("name section").lean() as unknown as Array<{ _id: mongoose.Types.ObjectId; name: string; section: string }>,
    ]);
    const tableMap = new Map(tables.map((table) => [table._id.toString(), table]));
    const checks = sessions.map((item) => {
      const checkOrders = orders.filter((order) => order.tableSessionId.toString() === item._id.toString());
      const checkPayments = payments.filter((payment) => payment.tableSessionId.toString() === item._id.toString());
      const subtotal = checkOrders.reduce((sum, order) => sum + order.subtotal, 0);
      const totals = calculateCheckTotals(subtotal, item.discountType ?? "none", item.discountValue ?? 0, branch.serviceChargePercent, branch.vatPercent);
      const savedTotal = item.billTotal ?? 0;
      const hasSavedTotals = savedTotal > 0;
      const total = hasSavedTotals || totals.total === 0 ? savedTotal : totals.total;
      const settled = checkPayments.reduce((sum, payment) => sum + payment.amount, 0);
      return {
        id: item._id.toString(), tableId: item.tableId.toString(),
        tableName: tableMap.get(item.tableId.toString())?.name ?? "Table",
        section: tableMap.get(item.tableId.toString())?.section ?? "",
        openedAt: item.openedAt, orders: checkOrders, payments: checkPayments,
        subtotal: totals.subtotal, discountType: item.discountType ?? "none",
        discountValue: item.discountValue ?? 0, discountAmount: item.discountAmount ?? totals.discountAmount,
        discountReason: item.discountReason ?? "", serviceCharge: hasSavedTotals ? item.billServiceCharge ?? totals.serviceCharge : totals.serviceCharge,
        vat: hasSavedTotals ? item.billVat ?? totals.vat : totals.vat, total,
        settledAmount: settled, due: Math.max(0, Math.round((total - settled) * 100) / 100),
        paymentStatus: getPaymentStatus(total, settled), posVersion: item.posVersion ?? 0,
      };
    });
    return NextResponse.json({ branch, checks });
  } catch (error) {
    logServerError("pos.checks.list.failed", error, { route: "/api/tenants/:tenantId/branches/:branchId/pos/checks", method: "GET" });
    return NextResponse.json({ error: "Unable to load POS checks." }, { status: 500 });
  }
}
