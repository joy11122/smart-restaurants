import { NextResponse } from "next/server";
import { randomBytes } from "node:crypto";
import { auth } from "../../../../../../../../../../auth";
import { connectToDatabase } from "@/lib/db";
import { getAuthorizedTenantMembership } from "@/lib/tenant-access";
import { RestaurantTable } from "@/models/restaurant-table";
import mongoose from "mongoose";

export const runtime = "nodejs";

export async function POST(request: Request, { params }: { params: Promise<{ tenantId: string; branchId: string; tableId: string }> }) {
  const session = await auth();
  if (!session?.user?.id) return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  try {
    const { tenantId, branchId, tableId } = await params;
    if (!mongoose.isValidObjectId(tableId)) return NextResponse.json({ error: "Invalid table." }, { status: 400 });
    const access = await getAuthorizedTenantMembership(session.user.id, tenantId, branchId);
    if (!access || !["owner", "manager"].includes(access.membership.role)) return NextResponse.json({ error: "QR management access denied." }, { status: 403 });
    await connectToDatabase();
    const qrToken = randomBytes(24).toString("base64url");
    const table = await RestaurantTable.findOneAndUpdate({ _id: tableId, tenantId, branchId }, { $set: { qrToken } }, { new: true }).select("name").lean();
    if (!table) return NextResponse.json({ error: "Table not found." }, { status: 404 });
    const origin = process.env.NEXT_PUBLIC_APP_URL || new URL(request.url).origin;
    return NextResponse.json({ qrUrl: `${origin}/q/${qrToken}` });
  } catch (error) {
    console.error("QR credential rotation failed:", error);
    return NextResponse.json({ error: "Unable to refresh QR credentials." }, { status: 500 });
  }
}
