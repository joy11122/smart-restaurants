import { NextResponse } from "next/server";
import { auth } from "../../../../../../../auth";
import { connectToDatabase } from "@/lib/db";
import { getAuthorizedTenantMembership } from "@/lib/tenant-access";
import { Branch } from "@/models/branch";
import { updateBranchSchema } from "@/validations/restaurant-setup";
import mongoose from "mongoose";
import { logServerError } from "@/lib/server-logger";

export const runtime = "nodejs";

export async function PATCH(request: Request, { params }: { params: Promise<{ tenantId: string; branchId: string }> }) {
  const session = await auth();
  if (!session?.user?.id) return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  try {
    const { tenantId, branchId } = await params;
    if (!mongoose.isValidObjectId(branchId)) return NextResponse.json({ error: "Invalid branch." }, { status: 400 });
    const access = await getAuthorizedTenantMembership(session.user.id, tenantId, branchId);
    if (!access || !["owner", "manager"].includes(access.membership.role)) return NextResponse.json({ error: "Branch settings access denied." }, { status: 403 });
    const parsed = updateBranchSchema.safeParse(await request.json() as unknown);
    if (!parsed.success) return NextResponse.json({ error: "Check the branch settings.", issues: parsed.error.flatten() }, { status: 400 });
    if (parsed.data.isActive === false && access.membership.role !== "owner") return NextResponse.json({ error: "Only the owner can deactivate a branch." }, { status: 403 });
    await connectToDatabase();
    const branch = await Branch.findOneAndUpdate({ _id: branchId, tenantId }, { $set: parsed.data }, { new: true, runValidators: true }).lean();
    if (!branch) return NextResponse.json({ error: "Branch not found." }, { status: 404 });
    return NextResponse.json({ branch });
  } catch (error) {
    logServerError("branches.update.failed", error, { route: "/api/tenants/:tenantId/branches/:branchId", method: "PATCH" });
    return NextResponse.json({ error: "Unable to update branch settings." }, { status: 500 });
  }
}
