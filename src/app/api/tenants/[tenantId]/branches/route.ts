import { NextResponse } from "next/server";
import { auth } from "../../../../../../auth";
import { connectToDatabase } from "@/lib/db";
import { getAuthorizedTenantMembership } from "@/lib/tenant-access";
import { Branch } from "@/models/branch";
import { Membership } from "@/models/membership";
import { createBranchSchema } from "@/validations/restaurant-setup";
import mongoose from "mongoose";
import { logServerError } from "@/lib/server-logger";

export const runtime = "nodejs";

export async function GET(_request: Request, { params }: { params: Promise<{ tenantId: string }> }) {
  const session = await auth();
  if (!session?.user?.id) return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  try {
    const { tenantId } = await params;
    const access = await getAuthorizedTenantMembership(session.user.id, tenantId);
    if (!access) return NextResponse.json({ error: "Workspace access denied." }, { status: 403 });
    await connectToDatabase();
    const branches = await Branch.find({ tenantId, _id: { $in: access.membership.branchIds } }).sort({ isDefault: -1, createdAt: 1 }).lean();
    return NextResponse.json({ branches });
  } catch (error) {
    logServerError("branches.list.failed", error, { route: "/api/tenants/:tenantId/branches", method: "GET" });
    return NextResponse.json({ error: "Unable to load branches." }, { status: 500 });
  }
}

export async function POST(request: Request, { params }: { params: Promise<{ tenantId: string }> }) {
  const session = await auth();
  if (!session?.user?.id) return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  try {
    const { tenantId } = await params;
    const access = await getAuthorizedTenantMembership(session.user.id, tenantId);
    if (!access || access.membership.role !== "owner") return NextResponse.json({ error: "Only the workspace owner can add branches." }, { status: 403 });
    const parsed = createBranchSchema.safeParse(await request.json() as unknown);
    if (!parsed.success) return NextResponse.json({ error: "Check the branch details.", issues: parsed.error.flatten() }, { status: 400 });
    await connectToDatabase();
    const branch = await Branch.create({ ...parsed.data, tenantId: new mongoose.Types.ObjectId(tenantId), isDefault: false, isActive: true });
    await Membership.updateOne({ tenantId, userId: session.user.id, role: "owner", status: "active" }, { $addToSet: { branchIds: branch._id } });
    return NextResponse.json({ branch }, { status: 201 });
  } catch (error) {
    if (typeof error === "object" && error !== null && "code" in error && error.code === 11000) return NextResponse.json({ error: "That branch URL is already used in this restaurant." }, { status: 409 });
    logServerError("branches.create.failed", error, { route: "/api/tenants/:tenantId/branches", method: "POST" });
    return NextResponse.json({ error: "Unable to create branch." }, { status: 500 });
  }
}
