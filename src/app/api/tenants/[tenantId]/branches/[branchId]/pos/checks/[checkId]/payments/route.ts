import { NextResponse } from "next/server";
import mongoose from "mongoose";
import { auth } from "../../../../../../../../../../../auth";
import { connectToDatabase } from "@/lib/db";
import { getAuthorizedTenantMembership } from "@/lib/tenant-access";
import { BillingCheck } from "@/models/billing-check";
import { calculateCashChange } from "@/lib/billing";
import { createPaymentSchema } from "@/validations/billing";

type Context = { params: Promise<{ tenantId: string; branchId: string; checkId: string }> };
const BILLING_ROLES = ["owner", "manager", "cashier"];

export async function POST(request: Request, { params }: Context) {
  const session = await auth();
  if (!session?.user?.id) return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  try {
    const { tenantId, branchId, checkId } = await params;
    if (!mongoose.isValidObjectId(checkId)) return NextResponse.json({ error: "Invalid billing check." }, { status: 400 });
    const access = await getAuthorizedTenantMembership(session.user.id, tenantId, branchId);
    if (!access || !BILLING_ROLES.includes(access.membership.role)) return NextResponse.json({ error: "Payment collection access required." }, { status: 403 });
    const parsed = createPaymentSchema.safeParse(await request.json() as unknown);
    if (!parsed.success) return NextResponse.json({ error: "Invalid payment details.", issues: parsed.error.flatten() }, { status: 400 });
    await connectToDatabase();

    const amountPoisha = Math.round(parsed.data.amount * 100);
    const receivedPoisha = Math.round(parsed.data.received * 100);
    const changePoisha = parsed.data.method === "cash" ? calculateCashChange(receivedPoisha, amountPoisha) : 0;
    if (parsed.data.method !== "cash" && receivedPoisha !== amountPoisha) {
      return NextResponse.json({ error: "For non-cash payments, received amount must equal the payment amount." }, { status: 400 });
    }
    const payment = {
      idempotencyKey: parsed.data.idempotencyKey,
      method: parsed.data.method,
      amountPoisha,
      receivedPoisha,
      changePoisha,
      reference: parsed.data.reference,
      recordedBy: new mongoose.Types.ObjectId(session.user.id),
      createdAt: new Date(),
    };
    const now = new Date();
    const check = await BillingCheck.findOneAndUpdate(
      {
        _id: checkId, tenantId, branchId, status: "open",
        payments: { $not: { $elemMatch: { idempotencyKey: parsed.data.idempotencyKey } } },
        $expr: { $lte: [{ $add: ["$paidPoisha", amountPoisha] }, "$totalPoisha"] },
      },
      [{
        $set: {
          payments: { $concatArrays: [{ $ifNull: ["$payments", []] }, [{ $literal: payment }]] },
          paidPoisha: { $add: [{ $ifNull: ["$paidPoisha", 0] }, amountPoisha] },
          status: { $cond: [{ $eq: [{ $add: [{ $ifNull: ["$paidPoisha", 0] }, amountPoisha] }, "$totalPoisha"] }, "paid", "open"] },
          paidAt: { $cond: [{ $eq: [{ $add: [{ $ifNull: ["$paidPoisha", 0] }, amountPoisha] }, "$totalPoisha"] }, now, "$paidAt"] },
          updatedAt: now,
        },
      }],
      { new: true },
    ).lean();
    if (!check) {
      const current = await BillingCheck.findOne({ _id: checkId, tenantId, branchId }).lean();
      if (!current) return NextResponse.json({ error: "Billing check not found." }, { status: 404 });
      const replay = current.payments.find((entry: { idempotencyKey: string }) => entry.idempotencyKey === parsed.data.idempotencyKey);
      if (replay) return NextResponse.json({ check: current, replayed: true });
      if (current.status !== "open") return NextResponse.json({ error: "This bill is already settled." }, { status: 409 });
      return NextResponse.json({ error: "Payment exceeds the outstanding balance. Refresh the bill." }, { status: 409 });
    }
    const finalCheck = await BillingCheck.findOne({ _id: checkId, tenantId, branchId }).lean();
    return NextResponse.json({ check: finalCheck });
  } catch (error) {
    console.error("Payment collection failed:", error);
    return NextResponse.json({ error: "Unable to record payment." }, { status: 500 });
  }
}
