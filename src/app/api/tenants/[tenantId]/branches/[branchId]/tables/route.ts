import { NextResponse } from "next/server";
import { randomBytes } from "node:crypto";
import { auth } from "../../../../../../../../auth";
import { connectToDatabase } from "@/lib/db";
import { getAuthorizedTenantMembership } from "@/lib/tenant-access";
import { Branch } from "@/models/branch";
import { RestaurantTable } from "@/models/restaurant-table";
import { createTableWithinPlan } from "@/lib/subscription-access";
import { createTableSchema } from "@/validations/restaurant-setup";
import { logServerError } from "@/lib/server-logger";

export const runtime = "nodejs";

export async function GET(_request: Request, { params }: { params: Promise<{ tenantId: string; branchId: string }> }) {
  const session = await auth();
  if (!session?.user?.id) return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  try {
    const { tenantId, branchId } = await params;
    const access = await getAuthorizedTenantMembership(session.user.id, tenantId, branchId);
    if (!access) return NextResponse.json({ error: "Branch access denied." }, { status: 403 });
    await connectToDatabase();
    const tables = await RestaurantTable.find({ tenantId, branchId }).select("-qrToken").sort({ section: 1, name: 1 }).lean();
    return NextResponse.json({ tables });
  } catch (error) {
    logServerError("tables.list.failed", error, { route: "/api/tenants/:tenantId/branches/:branchId/tables", method: "GET" });
    return NextResponse.json({ error: "Unable to load tables." }, { status: 500 });
  }
}

export async function POST(request: Request, { params }: { params: Promise<{ tenantId: string; branchId: string }> }) {
  const session = await auth();
  if (!session?.user?.id) return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  try {
    const { tenantId, branchId } = await params;
    const access = await getAuthorizedTenantMembership(session.user.id, tenantId, branchId);
    if (!access || !["owner", "manager"].includes(access.membership.role)) return NextResponse.json({ error: "Table management access denied." }, { status: 403 });
    const parsed = createTableSchema.safeParse(await request.json() as unknown);
    if (!parsed.success) return NextResponse.json({ error: "Check the table details.", issues: parsed.error.flatten() }, { status: 400 });
    await connectToDatabase();
    const branch = await Branch.exists({ _id: branchId, tenantId, isActive: true });
    if (!branch) return NextResponse.json({ error: "Active branch not found." }, { status: 404 });
    const qrToken = randomBytes(24).toString("base64url");
    const table = await createTableWithinPlan(tenantId, branchId, parsed.data, qrToken) as { _id: { toString(): string }; name: string; section: string; capacity: number; status: string };
    const origin = process.env.NEXT_PUBLIC_APP_URL || new URL(request.url).origin;
    return NextResponse.json({ table: { id: table._id.toString(), name: table.name, section: table.section, capacity: table.capacity, status: table.status }, qrUrl: `${origin}/q/${qrToken}` }, { status: 201 });
  } catch (error) {
    if (typeof error === "object" && error !== null && "code" in error && error.code === 11000) return NextResponse.json({ error: "A table with that name already exists in this branch." }, { status: 409 });
    if (error instanceof Error && /plan|trial|subscription|quota|tables/i.test(error.message)) return NextResponse.json({ error: error.message }, { status: 403 });
    logServerError("tables.create.failed", error, { route: "/api/tenants/:tenantId/branches/:branchId/tables", method: "POST" });
    return NextResponse.json({ error: "Unable to create table." }, { status: 500 });
  }
}
