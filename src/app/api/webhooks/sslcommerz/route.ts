import { NextResponse } from "next/server";
import mongoose from "mongoose";
import { connectToDatabase } from "@/lib/db";
import { PaymentGatewayConfig } from "@/models/payment-gateway-config";
import { PaymentIntent } from "@/models/payment-intent";
import { Payment } from "@/models/payment";
import { TableSession } from "@/models/table-session";
import { Order } from "@/models/order";
import { decryptPaymentSecret } from "@/lib/payment-crypto";
import { validateSslCommerzPayment } from "@/lib/sslcommerz";
import { getPaymentStatus } from "@/lib/pos-billing";
import { logServerError } from "@/lib/server-logger";

export const runtime = "nodejs";

export async function POST(request: Request) {
  try {
    await connectToDatabase();
    const form = await request.formData();
    const tranId = String(form.get("tran_id") ?? "");
    const validationId = String(form.get("val_id") ?? "");
    const status = String(form.get("status") ?? "");
    if (!/^[A-Z0-9]{10,30}$/.test(tranId)) return NextResponse.json({ error: "Invalid transaction." }, { status: 400 });
    const intent = await PaymentIntent.findOne({ tranId }).lean() as {
      _id: mongoose.Types.ObjectId; tenantId: mongoose.Types.ObjectId; branchId: mongoose.Types.ObjectId;
      tableSessionId: mongoose.Types.ObjectId; amount: number; currency: string; status: string; tranId: string;
    } | null;
    if (!intent) return NextResponse.json({ error: "Transaction not found." }, { status: 404 });
    if (intent.status === "paid") return NextResponse.json({ received: true });
    if (["FAILED", "CANCELLED", "EXPIRED", "UNATTEMPTED"].includes(status)) {
      await PaymentIntent.updateOne({ _id: intent._id, status: { $in: ["initiating", "pending"] } }, { $set: { status: status === "CANCELLED" ? "cancelled" : "failed", processedAt: new Date() } });
      return NextResponse.json({ received: true });
    }
    if (status !== "VALID" || !validationId) return NextResponse.json({ error: "Payment is not validated." }, { status: 400 });
    const config = await PaymentGatewayConfig.findOne({ tenantId: intent.tenantId, enabled: true }).lean() as { storeIdEncrypted: string; storePasswordEncrypted: string; sandbox: boolean } | null;
    if (!config) return NextResponse.json({ error: "Gateway configuration unavailable." }, { status: 409 });
    const validation = await validateSslCommerzPayment({
      storeId: decryptPaymentSecret(config.storeIdEncrypted),
      storePassword: decryptPaymentSecret(config.storePasswordEncrypted),
      sandbox: config.sandbox,
    }, validationId);
    const paidAmount = Number(validation.amount);
    if (!["VALID", "VALIDATED"].includes(validation.status ?? "") || validation.tran_id !== tranId ||
      !Number.isFinite(paidAmount) || Math.abs(paidAmount - intent.amount) > 0.009 ||
      validation.currency !== "BDT" || validation.currency_type !== "BDT") {
      await PaymentIntent.updateOne({ _id: intent._id, status: { $ne: "paid" } }, { $set: { status: "review", validationId, processedAt: new Date() } });
      return NextResponse.json({ error: "Payment requires manual reconciliation." }, { status: 409 });
    }
    if (validation.risk_level !== "0") {
      await PaymentIntent.updateOne({ _id: intent._id, status: { $ne: "paid" } }, { $set: { status: "review", validationId, processedAt: new Date() } });
      return NextResponse.json({ received: true, review: true });
    }

    const dbSession = await mongoose.startSession();
    try {
      await dbSession.withTransaction(async () => {
        const existing = await Payment.findOne({ tenantId: intent.tenantId, branchId: intent.branchId, tableSessionId: intent.tableSessionId, idempotencyKey: "ssl:" + tranId }).session(dbSession);
        if (existing) {
          await PaymentIntent.updateOne({ _id: intent._id }, { $set: { status: "paid", validationId, processedAt: new Date() } }, { session: dbSession });
          return;
        }
        const tableSession = await TableSession.findOne({ _id: intent.tableSessionId, tenantId: intent.tenantId, branchId: intent.branchId, status: "open" }).session(dbSession);
        if (!tableSession) throw new Error("PAYMENT_SESSION_CLOSED");
        const unfinished = await Order.countDocuments({ tenantId: intent.tenantId, branchId: intent.branchId, tableSessionId: intent.tableSessionId, status: { $nin: ["served", "cancelled"] } }).session(dbSession);
        if (unfinished > 0) throw new Error("PAYMENT_ORDERS_UNFINISHED");
        const settled = tableSession.settledAmount ?? 0;
        const total = tableSession.billTotal ?? 0;
        const nextSettled = Math.round((settled + intent.amount) * 100) / 100;
        if (intent.amount > total - settled + 0.009) throw new Error("PAYMENT_AMOUNT_EXCEEDS_DUE");
        await Payment.create([{
          tenantId: intent.tenantId, branchId: intent.branchId, tableSessionId: intent.tableSessionId,
          idempotencyKey: "ssl:" + tranId, method: "online", amount: intent.amount,
          reference: validation.bank_tran_id ?? tranId, provider: "sslcommerz", receivedBy: null,
        }], { session: dbSession });
        const updated = await TableSession.findOneAndUpdate(
          { _id: intent.tableSessionId, tenantId: intent.tenantId, branchId: intent.branchId, status: "open", settledAmount: settled },
          { $set: { settledAmount: nextSettled, paymentStatus: getPaymentStatus(total, nextSettled) }, $inc: { posVersion: 1 } },
          { new: true, session: dbSession },
        );
        if (!updated) throw new Error("PAYMENT_CONCURRENT_UPDATE");
        await PaymentIntent.updateOne({ _id: intent._id, status: { $in: ["initiating", "pending", "review"] } }, { $set: {
          status: "paid", validationId, bankTransactionId: validation.bank_tran_id ?? "",
          paymentChannel: validation.card_type ?? "", processedAt: new Date(),
        } }, { session: dbSession });
      });
    } catch (error) {
      if (error instanceof Error && error.message.startsWith("PAYMENT_")) {
        await PaymentIntent.updateOne({ _id: intent._id, status: { $ne: "paid" } }, { $set: { status: "review", validationId, processedAt: new Date() } });
        return NextResponse.json({ received: true, review: true });
      }
      throw error;
    } finally {
      await dbSession.endSession();
    }
    return NextResponse.json({ received: true });
  } catch (error) {
    logServerError("sslcommerz.webhook.failed", error, { route: "/api/webhooks/sslcommerz", method: "POST" });
    return NextResponse.json({ error: "Unable to process payment notification." }, { status: 500 });
  }
}
