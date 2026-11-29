import { NextResponse } from "next/server";
import { auth } from "../../../../../../../../../auth";
import { connectToDatabase } from "@/lib/db";
import { getAuthorizedTenantMembership } from "@/lib/tenant-access";
import { TableSession } from "@/models/table-session";
import { RestaurantTable } from "@/models/restaurant-table";

type Context = { params: Promise<{ tenantId: string; branchId: string }> };

export async function GET(_request: Request, { params }: Context) {
  const session = await auth();
  if (!session?.user?.id) return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  try {
    const { tenantId, branchId } = await params;
    const access = await getAuthorizedTenantMembership(session.user.id, tenantId, branchId);
    if (!access) return NextResponse.json({ error: "Branch access denied." }, { status: 403 });
    await connectToDatabase();
    const sessions = await TableSession.find({ tenantId, branchId, status: "open" }).sort({ openedAt: 1 }).lean();
    const tableIds = sessions.map((item) => item.tableId);
    const tables = await RestaurantTable.find({ _id: { $in: tableIds }, tenantId, branchId }).select("name section").lean();
    const tableMap = new Map(tables.map((table) => [table._id.toString(), table]));
    return NextResponse.json({ sessions: sessions.map((item) => ({
      id: item._id.toString(),
      tableId: item.tableId.toString(),
      tableName: tableMap.get(item.tableId.toString())?.name ?? "Table",
      section: tableMap.get(item.tableId.toString())?.section ?? "",
      openedAt: item.openedAt,
    })) });
  } catch (error) {
    console.error("Table session listing failed:", error);
    return NextResponse.json({ error: "Unable to load open table sessions." }, { status: 500 });
  }
}
