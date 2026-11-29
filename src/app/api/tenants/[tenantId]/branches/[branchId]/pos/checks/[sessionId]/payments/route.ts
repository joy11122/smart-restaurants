import { NextResponse } from "next/server";
import mongoose from "mongoose";
import { auth } from "../../../../../../../../../../../auth";
import { connectToDatabase } from "@/lib/db";
import { getAuthorizedTenantMembership } from "@/lib/tenant-access";
import { Branch } from "@/models/branch";
import { Order } from "@/models/order";
import { Payment } from "@/models/payment";
import { PaymentIntent } from "@/models/payment-intent";
import { TableSession } from "@/models/table-session";
import { calculateCheckTotals, calculateCashChange, getPaymentStatus } from "@/lib/pos-billing";
import { createPaymentSchema } from "@/validations/pos";
import { logServerError } from "@/lib/server-logger";

type Context = { params: Promise<{ tenantId: string; branchId: string; sessionId: string }> };

export async function POST(request: Request, { params }: Context) {
  const session = await auth();
  if (!session?.user?.id) return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  try {
    const { tenantId, branchId, sessionId } = await params;
    if (![tenantId, branchId, sessionId].every(mongoose.isValidObjectId)) return NextResponse.json({ error: "Invalid check reference." }, { status: 400 });
    const access = await getAuthorizedTenantMembership(session.user.id, tenantId, branchId);
    if (!access || !["owner", "manager", "cashier"].includes(access.membership.role)) return NextResponse.json({ error: "POS settlement permission required." }, { status: 403 });
    const parsed = createPaymentSchema.safeParse(await request.json() as unknown);
    if (!parsed.success) return NextResponse.json({ error: "Enter valid payment details.", issues: parsed.error.flatten() }, { status: 400 });
    await connectToDatabase();

    const prior = await Payment.findOne({ tenantId, branchId, tableSessionId: sessionId, idempotencyKey: parsed.data.idempotencyKey }).lean();
    if (prior) return NextResponse.json({ success: true, replayed: true, payment: prior });
    const pendingOnlinePayment = await PaymentIntent.exists({ tenantId, branchId, tableSessionId: sessionId, status: { $in: ["initiating", "pending", "review"] } });
    if (pendingOnlinePayment) return NextResponse.json({ error: "An online payment is pending or under review. Refresh after it is resolved." }, { status: 409 });

    const tableSession = await TableSession.findOne({ _id: sessionId, tenantId, branchId, status: "open" }).lean() as unknown as {
      settledAmount?: number; discountType?: "none" | "fixed" | "percent"; discountValue?: number;
      billTotal?: number; posVersion?: number;
    } | null;
    const branch = await Branch.findOne({ _id: branchId, tenantId, isActive: true }).select("serviceChargePercent vatPercent").lean() as unknown as {
      serviceChargePercent: number; vatPercent: number;
    } | null;
    const orders = await Order.find({ tenantId, branchId, tableSessionId: sessionId, status: { $ne: "cancelled" } }).select("subtotal").lean() as unknown as Array<{ subtotal: number }>;
    const existingPayments = await Payment.find({ tenantId, branchId, tableSessionId: sessionId }).select("amount").lean() as unknown as Array<{ amount: number }>;
    if (!tableSession) return NextResponse.json({ error: "Open check not found." }, { status: 404 });
    if (!branch) return NextResponse.json({ error: "Active branch not found." }, { status: 404 });
    const unfinished = await Order.countDocuments({ tenantId, branchId, tableSessionId: sessionId, status: { $nin: ["served", "cancelled"] } });
    if (unfinished > 0) return NextResponse.json({ error: "Serve or cancel every order before accepting payment." }, { status: 409 });
    const settled = existingPayments.reduce((sum, payment) => sum + payment.amount, 0);
    if (Math.abs(settled - (tableSession.settledAmount ?? 0)) > 0.009) return NextResponse.json({ error: "Payment ledger and check balance need reconciliation. Contact a manager." }, { status: 409 });
    const subtotal = orders.reduce((sum, order) => sum + order.subtotal, 0);
    const calculated = calculateCheckTotals(subtotal, tableSession.discountType ?? "none", tableSession.discountValue ?? 0, branch.serviceChargePercent, branch.vatPercent);
    const savedBillTotal = tableSession.billTotal ?? 0;
    const total = savedBillTotal > 0 || calculated.total === 0 ? savedBillTotal : calculated.total;
    const due = Math.max(0, Math.round((total - settled) * 100) / 100);
    if (due <= 0) return NextResponse.json({ error: "This check is already fully paid." }, { status: 409 });
    if (parsed.data.amount > due + 0.009) return NextResponse.json({ error: "Payment cannot exceed the outstanding balance." }, { status: 400 });
    const cashReceived = parsed.data.method === "cash" ? parsed.data.cashReceived ?? 0 : null;
    const change = cashReceived === null ? 0 : calculateCashChange(parsed.data.amount, cashReceived);
    const nextSettled = Math.round((settled + parsed.data.amount) * 100) / 100;
    const nextStatus = getPaymentStatus(total, nextSettled);
    const version = tableSession.posVersion ?? 0;
    let paymentResult: { id: string; method: string; amount: number; cashReceived: number | null; change: number; receivedAt: Date } | null = null;
    const dbSession = await mongoose.startSession();
    try {
      await dbSession.withTransaction(async () => {
        const [created] = await Payment.create([{
          tenantId, branchId, tableSessionId: sessionId, idempotencyKey: parsed.data.idempotencyKey,
          method: parsed.data.method, amount: parsed.data.amount, cashReceived, change,
          reference: parsed.data.reference, receivedBy: session.user.id,
        }], { session: dbSession });
        const updated = await TableSession.findOneAndUpdate(
          { _id: sessionId, tenantId, branchId, status: "open", posVersion: { $in: [version, null] }, settledAmount: { $in: [tableSession.settledAmount ?? 0, null] } },
          { $set: {
            billSubtotal: calculated.subtotal, billServiceCharge: calculated.serviceCharge, billVat: calculated.vat,
            billTotal: total, settledAmount: nextSettled, paymentStatus: nextStatus,
          }, $inc: { posVersion: 1 } },
          { new: true, runValidators: true, session: dbSession },
        ).lean();
        if (!updated) throw new Error("POS_CONFLICT");
        paymentResult = {
          id: created._id.toString(), method: created.method, amount: created.amount,
          cashReceived: created.cashReceived, change: created.change, receivedAt: created.receivedAt,
        };
      });
    } catch (error) {
      if (error instanceof Error && error.message === "POS_CONFLICT") {
        return NextResponse.json({ error: "Another payment or check change happened at the same time. Refresh and try again." }, { status: 409 });
      }
      if (typeof error === "object" && error !== null && "code" in error && error.code === 11000) {
        const replay = await Payment.findOne({ tenantId, branchId, tableSessionId: sessionId, idempotencyKey: parsed.data.idempotencyKey }).lean();
        if (replay) return NextResponse.json({ success: true, replayed: true, payment: replay });
      }
      throw error;
    } finally {
      await dbSession.endSession();
    }
    return NextResponse.json({
      success: true, replayed: false, payment: paymentResult,
      settledAmount: nextSettled, due: Math.max(0, Math.round((total - nextSettled) * 100) / 100), paymentStatus: nextStatus,
    }, { status: 201 });
  } catch (error) {
    logServerError("pos.payment.record.failed", error, { route: "/api/tenants/:tenantId/branches/:branchId/pos/checks/:sessionId/payments", method: "POST" });
    return NextResponse.json({ error: "Unable to record payment. Please refresh and try again." }, { status: 500 });
  }
}
