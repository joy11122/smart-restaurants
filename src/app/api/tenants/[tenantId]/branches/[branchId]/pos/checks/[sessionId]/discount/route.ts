import { NextResponse } from "next/server";
import mongoose from "mongoose";
import { auth } from "../../../../../../../../../../../auth";
import { connectToDatabase } from "@/lib/db";
import { getAuthorizedTenantMembership } from "@/lib/tenant-access";
import { Branch } from "@/models/branch";
import { Order } from "@/models/order";
import { TableSession } from "@/models/table-session";
import { PaymentIntent } from "@/models/payment-intent";
import { calculateCheckTotals } from "@/lib/pos-billing";
import { updateCheckDiscountSchema } from "@/validations/pos";
import { logServerError } from "@/lib/server-logger";

type Context = { params: Promise<{ tenantId: string; branchId: string; sessionId: string }> };

export async function PATCH(request: Request, { params }: Context) {
  const session = await auth();
  if (!session?.user?.id) return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  try {
    const { tenantId, branchId, sessionId } = await params;
    if (![tenantId, branchId, sessionId].every(mongoose.isValidObjectId)) return NextResponse.json({ error: "Invalid check reference." }, { status: 400 });
    const access = await getAuthorizedTenantMembership(session.user.id, tenantId, branchId);
    if (!access || !["owner", "manager", "cashier"].includes(access.membership.role)) return NextResponse.json({ error: "POS discount permission required." }, { status: 403 });
    const parsed = updateCheckDiscountSchema.safeParse(await request.json() as unknown);
    if (!parsed.success) return NextResponse.json({ error: "Enter a valid discount.", issues: parsed.error.flatten() }, { status: 400 });
    await connectToDatabase();
    const tableSession = await TableSession.findOne({ _id: sessionId, tenantId, branchId, status: "open" }).lean() as unknown as {
      settledAmount?: number; posVersion?: number;
    } | null;
    const branch = await Branch.findOne({ _id: branchId, tenantId, isActive: true }).select("serviceChargePercent vatPercent").lean() as unknown as {
      serviceChargePercent: number; vatPercent: number;
    } | null;
    const orders = await Order.find({ tenantId, branchId, tableSessionId: sessionId, status: { $ne: "cancelled" } }).select("subtotal").lean() as unknown as Array<{ subtotal: number }>;
    if (!tableSession) return NextResponse.json({ error: "Open check not found." }, { status: 404 });
    if (!branch) return NextResponse.json({ error: "Active branch not found." }, { status: 404 });
    if ((tableSession.settledAmount ?? 0) > 0) return NextResponse.json({ error: "Discounts cannot be changed after a payment has been recorded." }, { status: 409 });
    const pendingOnlinePayment = await PaymentIntent.exists({ tenantId, branchId, tableSessionId: sessionId, status: { $in: ["initiating", "pending", "review"] } });
    if (pendingOnlinePayment) return NextResponse.json({ error: "A provider payment is pending or under review. Resolve it before changing this check." }, { status: 409 });
    const subtotal = orders.reduce((sum, order) => sum + order.subtotal, 0);
    const totals = calculateCheckTotals(subtotal, parsed.data.discountType, parsed.data.discountValue, branch.serviceChargePercent, branch.vatPercent);
    const updated = await TableSession.findOneAndUpdate(
      { _id: sessionId, tenantId, branchId, status: "open", posVersion: { $in: [tableSession.posVersion ?? 0, null] }, settledAmount: { $in: [0, null] } },
      { $set: {
        discountType: parsed.data.discountType, discountValue: parsed.data.discountValue,
        discountAmount: totals.discountAmount, discountReason: parsed.data.discountReason,
        discountAppliedBy: session.user.id, discountUpdatedAt: new Date(),
        billSubtotal: totals.subtotal, billServiceCharge: totals.serviceCharge, billVat: totals.vat, billTotal: totals.total,
      }, $inc: { posVersion: 1 } },
      { new: true, runValidators: true },
    ).lean();
    if (!updated) return NextResponse.json({ error: "This check changed just now. Refresh and try again." }, { status: 409 });
    return NextResponse.json({ success: true, totals, posVersion: (tableSession.posVersion ?? 0) + 1 });
  } catch (error) {
    logServerError("pos.discount.update.failed", error, { route: "/api/tenants/:tenantId/branches/:branchId/pos/checks/:sessionId/discount", method: "PATCH" });
    return NextResponse.json({ error: "Unable to apply discount." }, { status: 500 });
  }
}
