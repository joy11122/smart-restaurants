import { NextResponse } from "next/server";
import mongoose from "mongoose";
import { auth } from "../../../../../../../auth";
import { connectToDatabase } from "@/lib/db";
import { getAuthorizedTenantMembership } from "@/lib/tenant-access";
import { PaymentGatewayConfig } from "@/models/payment-gateway-config";
import { PaymentIntent } from "@/models/payment-intent";
import { encryptPaymentSecret } from "@/lib/payment-crypto";
import { sslCommerzConfigSchema } from "@/validations/payment-gateway";
import { logServerError } from "@/lib/server-logger";

type Context = { params: Promise<{ tenantId: string }> };

export async function GET(_request: Request, { params }: Context) {
  const session = await auth();
  if (!session?.user?.id) return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  try {
    const { tenantId } = await params;
    const access = await getAuthorizedTenantMembership(session.user.id, tenantId);
    if (!access || !["owner", "manager"].includes(access.membership.role)) return NextResponse.json({ error: "Payment settings access required." }, { status: 403 });
    const config = await PaymentGatewayConfig.findOne({ tenantId }).select("provider sandbox enabled updatedAt").lean();
    return NextResponse.json({ configured: Boolean(config), config });
  } catch (error) {
    logServerError("payment_gateway.config.read.failed", error, { route: "/api/tenants/:tenantId/payment-gateways/sslcommerz", method: "GET" });
    return NextResponse.json({ error: "Unable to load payment settings." }, { status: 500 });
  }
}

export async function PUT(request: Request, { params }: Context) {
  const session = await auth();
  if (!session?.user?.id) return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  try {
    const { tenantId } = await params;
    if (!mongoose.isValidObjectId(tenantId)) return NextResponse.json({ error: "Invalid tenant reference." }, { status: 400 });
    const access = await getAuthorizedTenantMembership(session.user.id, tenantId);
    if (!access || access.membership.role !== "owner") return NextResponse.json({ error: "Only the restaurant owner can configure payment gateways." }, { status: 403 });
    const parsed = sslCommerzConfigSchema.safeParse(await request.json() as unknown);
    if (!parsed.success) return NextResponse.json({ error: "Enter valid SSLCommerz credentials.", issues: parsed.error.flatten() }, { status: 400 });
    await connectToDatabase();
    const value = parsed.data;
    const pending = await PaymentIntent.exists({ tenantId, status: { $in: ["initiating", "pending", "review"] } });
    if (pending) return NextResponse.json({ error: "Resolve pending or reviewed payments before rotating or disabling gateway credentials." }, { status: 409 });
    await PaymentGatewayConfig.findOneAndUpdate(
      { tenantId },
      { $set: {
        provider: "sslcommerz",
        storeIdEncrypted: encryptPaymentSecret(value.storeId),
        storePasswordEncrypted: encryptPaymentSecret(value.storePassword),
        sandbox: value.sandbox,
        enabled: value.enabled,
        configuredBy: session.user.id,
      } },
      { upsert: true, new: true, runValidators: true, setDefaultsOnInsert: true },
    );
    return NextResponse.json({ success: true, configured: true, sandbox: value.sandbox, enabled: value.enabled });
  } catch (error) {
    logServerError("payment_gateway.config.save.failed", error, { route: "/api/tenants/:tenantId/payment-gateways/sslcommerz", method: "PUT" });
    return NextResponse.json({ error: "Unable to save payment settings. Check PAYMENT_ENCRYPTION_KEY." }, { status: 500 });
  }
}
