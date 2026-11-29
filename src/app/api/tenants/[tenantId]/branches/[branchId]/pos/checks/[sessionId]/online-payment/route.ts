import { NextResponse } from "next/server";
import mongoose from "mongoose";
import { auth } from "../../../../../../../../../../../auth";
import { connectToDatabase } from "@/lib/db";
import { getAuthorizedTenantMembership } from "@/lib/tenant-access";
import { PaymentGatewayConfig } from "@/models/payment-gateway-config";
import { PaymentIntent } from "@/models/payment-intent";
import { TableSession } from "@/models/table-session";
import { Order } from "@/models/order";
import { Branch } from "@/models/branch";
import { Tenant } from "@/models/tenant";
import { decryptPaymentSecret } from "@/lib/payment-crypto";
import { initiateSslCommerzPayment } from "@/lib/sslcommerz";
import { onlinePaymentSchema } from "@/validations/payment-gateway";
import { logServerError } from "@/lib/server-logger";
import { calculateCheckTotals } from "@/lib/pos-billing";

type Context = { params: Promise<{ tenantId: string; branchId: string; sessionId: string }> };

export async function POST(request: Request, { params }: Context) {
  const session = await auth();
  let createdIntentId = "";
  if (!session?.user?.id) return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  try {
    const { tenantId, branchId, sessionId } = await params;
    if (![tenantId, branchId, sessionId].every(mongoose.isValidObjectId)) return NextResponse.json({ error: "Invalid check reference." }, { status: 400 });
    const access = await getAuthorizedTenantMembership(session.user.id, tenantId, branchId);
    if (!access || !["owner", "manager", "cashier"].includes(access.membership.role)) return NextResponse.json({ error: "POS settlement permission required." }, { status: 403 });
    const parsed = onlinePaymentSchema.safeParse(await request.json() as unknown);
    if (!parsed.success) return NextResponse.json({ error: "Invalid checkout request." }, { status: 400 });
    await connectToDatabase();

    const prior = await PaymentIntent.findOne({ tenantId, tableSessionId: sessionId, idempotencyKey: parsed.data.idempotencyKey }).lean() as { gatewayUrl?: string; status: string } | null;
    if (prior?.gatewayUrl && prior.status === "pending") return NextResponse.json({ checkoutUrl: prior.gatewayUrl, replayed: true });
    if (prior) return NextResponse.json({ error: "This checkout attempt is no longer reusable. Start a new payment attempt." }, { status: 409 });

    const [config, tableSession, branch, tenant] = await Promise.all([
      PaymentGatewayConfig.findOne({ tenantId, enabled: true }).lean() as Promise<{ storeIdEncrypted: string; storePasswordEncrypted: string; sandbox: boolean } | null>,
      TableSession.findOne({ _id: sessionId, tenantId, branchId, status: "open" }).lean() as Promise<{ _id: mongoose.Types.ObjectId; settledAmount?: number; billTotal?: number; posVersion?: number } | null>,
      Branch.findOne({ _id: branchId, tenantId, isActive: true }).select("name address city phone serviceChargePercent vatPercent").lean() as Promise<{ name: string; address: string; city: string; phone: string; serviceChargePercent: number; vatPercent: number } | null>,
      Tenant.findOne({ _id: tenantId, status: { $in: ["trialing", "active"] } }).select("name contactEmail contactPhone currency").lean() as Promise<{ name: string; contactEmail: string; contactPhone: string; currency: string } | null>,
    ]);
    if (!config || !tableSession || !branch || !tenant) return NextResponse.json({ error: "Online payments are not configured or this check is unavailable." }, { status: 409 });
    if (tenant.currency !== "BDT") return NextResponse.json({ error: "SSLCommerz checkout currently supports BDT checks only." }, { status: 400 });
    const unfinished = await Order.countDocuments({ tenantId, branchId, tableSessionId: sessionId, status: { $nin: ["served", "cancelled"] } });
    if (unfinished > 0) return NextResponse.json({ error: "Serve or cancel every order before accepting payment." }, { status: 409 });
    const orders = await Order.find({ tenantId, branchId, tableSessionId: sessionId, status: { $ne: "cancelled" } }).select("subtotal").lean() as unknown as Array<{ subtotal: number }>;
    const subtotal = orders.reduce((sum, order) => sum + order.subtotal, 0);
    const discountType = (tableSession as { discountType?: "none" | "fixed" | "percent" }).discountType ?? "none";
    const discountValue = (tableSession as { discountValue?: number }).discountValue ?? 0;
    const calculated = calculateCheckTotals(subtotal, discountType, discountValue, branch.serviceChargePercent, branch.vatPercent);
    const total = (tableSession.billTotal ?? 0) > 0 || calculated.total === 0 ? tableSession.billTotal ?? 0 : calculated.total;
    const settled = tableSession.settledAmount ?? 0;
    const currentVersion = (tableSession as { posVersion?: number }).posVersion ?? 0;
    const savedTotals = await TableSession.findOneAndUpdate(
      { _id: sessionId, tenantId, branchId, status: "open", posVersion: { $in: [currentVersion, null] }, settledAmount: { $in: [settled, null] } },
      { $set: { billSubtotal: calculated.subtotal, billServiceCharge: calculated.serviceCharge, billVat: calculated.vat, billTotal: total }, $inc: { posVersion: 1 } },
      { new: true },
    );
    if (!savedTotals) return NextResponse.json({ error: "The check changed. Refresh and try again." }, { status: 409 });
    const amount = Math.round((total - settled) * 100) / 100;
    if (amount < 10 || amount > 500000) return NextResponse.json({ error: "SSLCommerz supports payments from BDT 10.00 to BDT 500,000.00." }, { status: 400 });

    const tranId = "SR" + Date.now().toString(36).toUpperCase() + crypto.randomUUID().replace(/-/g, "").slice(0, 12).toUpperCase();
    const intent = await PaymentIntent.create({
      tenantId, branchId, tableSessionId: sessionId, provider: "sslcommerz",
      idempotencyKey: parsed.data.idempotencyKey, tranId, amount, currency: "BDT", status: "initiating",
    });
    createdIntentId = intent._id.toString();
    const configuredAppUrl = process.env.NEXT_PUBLIC_APP_URL;
    if (!configuredAppUrl) throw new Error("NEXT_PUBLIC_APP_URL is required for online payments.");
    const appUrl = new URL(configuredAppUrl);
    if (appUrl.protocol !== "https:" && !(process.env.NODE_ENV !== "production" && appUrl.hostname === "localhost" && appUrl.protocol === "http:")) {
      throw new Error("NEXT_PUBLIC_APP_URL must use HTTPS in production.");
    }
    const appOrigin = appUrl.origin;
    const customerPhone = tenant.contactPhone || branch.phone;
    if (!customerPhone) return NextResponse.json({ error: "Add a restaurant contact phone before enabling online payments." }, { status: 400 });
    const credentials = {
      storeId: decryptPaymentSecret(config.storeIdEncrypted),
      storePassword: decryptPaymentSecret(config.storePasswordEncrypted),
      sandbox: config.sandbox,
    };
    const urls = {
      successUrl: appOrigin + "/payment/return?status=success",
      failUrl: appOrigin + "/payment/return?status=failed",
      cancelUrl: appOrigin + "/payment/return?status=cancelled",
      ipnUrl: appOrigin + "/api/webhooks/sslcommerz",
    };
    const checkout = await initiateSslCommerzPayment({
      credentials, tranId, amount, currency: "BDT",
      customerName: tenant.name, customerEmail: tenant.contactEmail, customerPhone,
      address: branch.address + ", " + branch.city, ...urls,
    });
    await PaymentIntent.updateOne({ _id: intent._id, status: "initiating" }, { $set: { status: "pending", gatewaySessionKey: checkout.sessionKey, gatewayUrl: checkout.gatewayUrl } });
    return NextResponse.json({ checkoutUrl: checkout.gatewayUrl, replayed: false }, { status: 201 });
  } catch (error) {
    if (createdIntentId) {
      await PaymentIntent.updateOne({ _id: createdIntentId, status: "initiating" }, { $set: { status: "failed", processedAt: new Date() } }).catch(() => undefined);
    }
    logServerError("pos.online_payment.initiate.failed", error, { route: "/api/tenants/:tenantId/branches/:branchId/pos/checks/:sessionId/online-payment", method: "POST" });
    return NextResponse.json({ error: "Unable to start online payment. Please try again." }, { status: 500 });
  }
}
