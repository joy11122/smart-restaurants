import { NextResponse } from "next/server";
import mongoose from "mongoose";
import { auth } from "../../../../../../../../../../auth";
import { connectToDatabase } from "@/lib/db";
import { getAuthorizedTenantMembership } from "@/lib/tenant-access";
import { BillingCheck } from "@/models/billing-check";

type Context = { params: Promise<{ tenantId: string; branchId: string; checkId: string }> };
const BILLING_ROLES = ["owner", "manager", "cashier"];

export async function GET(_request: Request, { params }: Context) {
  const session = await auth();
  if (!session?.user?.id) return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  try {
    const { tenantId, branchId, checkId } = await params;
    if (!mongoose.isValidObjectId(checkId)) return NextResponse.json({ error: "Invalid billing check." }, { status: 400 });
    const access = await getAuthorizedTenantMembership(session.user.id, tenantId, branchId);
    if (!access || !BILLING_ROLES.includes(access.membership.role)) return NextResponse.json({ error: "POS access required." }, { status: 403 });
    await connectToDatabase();
    const check = await BillingCheck.findOne({ _id: checkId, tenantId, branchId }).lean();
    if (!check) return NextResponse.json({ error: "Billing check not found." }, { status: 404 });
    return NextResponse.json({ check });
  } catch (error) {
    console.error("Billing check retrieval failed:", error);
    return NextResponse.json({ error: "Unable to load the bill." }, { status: 500 });
  }
}
