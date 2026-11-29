import { NextResponse } from "next/server";
import { auth } from "../../../../../../../../../auth";
import { connectToDatabase } from "@/lib/db";
import { getAuthorizedTenantMembership } from "@/lib/tenant-access";
import { RestaurantTable } from "@/models/restaurant-table";
import { updateTableSchema } from "@/validations/restaurant-setup";
import mongoose from "mongoose";
import { logServerError } from "@/lib/server-logger";

export const runtime = "nodejs";

export async function PATCH(request: Request, { params }: { params: Promise<{ tenantId: string; branchId: string; tableId: string }> }) {
  const session = await auth();
  if (!session?.user?.id) return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  try {
    const { tenantId, branchId, tableId } = await params;
    if (!mongoose.isValidObjectId(tableId)) return NextResponse.json({ error: "Invalid table." }, { status: 400 });
    const access = await getAuthorizedTenantMembership(session.user.id, tenantId, branchId);
    if (!access || !["owner", "manager"].includes(access.membership.role)) return NextResponse.json({ error: "Table management access denied." }, { status: 403 });
    const parsed = updateTableSchema.safeParse(await request.json() as unknown);
    if (!parsed.success) return NextResponse.json({ error: "Check the table details.", issues: parsed.error.flatten() }, { status: 400 });
    await connectToDatabase();
    const table = await RestaurantTable.findOneAndUpdate({ _id: tableId, tenantId, branchId }, { $set: parsed.data }, { new: true, runValidators: true }).select("-qrToken").lean();
    if (!table) return NextResponse.json({ error: "Table not found." }, { status: 404 });
    return NextResponse.json({ table });
  } catch (error) {
    logServerError("tables.update.failed", error, { route: "/api/tenants/:tenantId/branches/:branchId/tables/:tableId", method: "PATCH" });
    return NextResponse.json({ error: "Unable to update table." }, { status: 500 });
  }
}

export async function DELETE(_request: Request, { params }: { params: Promise<{ tenantId: string; branchId: string; tableId: string }> }) {
  const session = await auth();
  if (!session?.user?.id) return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  try {
    const { tenantId, branchId, tableId } = await params;
    if (!mongoose.isValidObjectId(tableId)) return NextResponse.json({ error: "Invalid table." }, { status: 400 });
    const access = await getAuthorizedTenantMembership(session.user.id, tenantId, branchId);
    if (!access || access.membership.role !== "owner") return NextResponse.json({ error: "Only the owner can remove tables." }, { status: 403 });
    await connectToDatabase();
    const result = await RestaurantTable.deleteOne({ _id: tableId, tenantId, branchId });
    if (!result.deletedCount) return NextResponse.json({ error: "Table not found." }, { status: 404 });
    return NextResponse.json({ success: true });
  } catch (error) {
    logServerError("tables.delete.failed", error, { route: "/api/tenants/:tenantId/branches/:branchId/tables/:tableId", method: "DELETE" });
    return NextResponse.json({ error: "Unable to remove table." }, { status: 500 });
  }
}
