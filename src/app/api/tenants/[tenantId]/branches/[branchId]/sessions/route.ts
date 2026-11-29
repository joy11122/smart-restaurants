import { NextResponse } from "next/server";
import mongoose from "mongoose";
import { auth } from "../../../../../../../../auth";
import { connectToDatabase } from "@/lib/db";
import { getAuthorizedTenantMembership } from "@/lib/tenant-access";
import { TableSession } from "@/models/table-session";
import { RestaurantTable } from "@/models/restaurant-table";
import { logServerError } from "@/lib/server-logger";

type Context = { params: Promise<{ tenantId: string; branchId: string }> };

export async function GET(_request: Request, { params }: Context) {
  const session = await auth();
  if (!session?.user?.id) return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  try {
    const { tenantId, branchId } = await params;
    const access = await getAuthorizedTenantMembership(session.user.id, tenantId, branchId);
    if (!access) return NextResponse.json({ error: "Branch access denied." }, { status: 403 });
    await connectToDatabase();
    const sessions = await TableSession.find({ tenantId, branchId, status: "open" }).sort({ openedAt: 1 }).lean() as unknown as Array<{ _id: mongoose.Types.ObjectId; tableId: mongoose.Types.ObjectId; openedAt: Date }>;
    const tableIds = sessions.map((item) => item.tableId);
    const tables = await RestaurantTable.find({ _id: { $in: tableIds }, tenantId, branchId }).select("name section").lean() as unknown as Array<{ _id: mongoose.Types.ObjectId; name: string; section: string }>;
    const tableMap = new Map(tables.map((table) => [table._id.toString(), table]));
    return NextResponse.json({ sessions: sessions.map((item) => ({
      id: item._id.toString(),
      tableId: item.tableId.toString(),
      tableName: tableMap.get(item.tableId.toString())?.name ?? "Table",
      section: tableMap.get(item.tableId.toString())?.section ?? "",
      openedAt: item.openedAt,
    })) });
  } catch (error) {
    logServerError("table.sessions.list.failed", error, { route: "/api/tenants/:tenantId/branches/:branchId/sessions", method: "GET" });
    return NextResponse.json({ error: "Unable to load open table sessions." }, { status: 500 });
  }
}
