import { NextResponse } from "next/server";
import { auth } from "../../../../../auth";
import { connectToDatabase } from "@/lib/db";
import { isPlatformAdmin } from "@/lib/authz";
import { approveTenant, reactivateTenant, suspendTenant } from "@/services/tenant-admin";
import { tenantAdminActionSchema } from "@/validations/tenant";
import { AuditLog } from "@/models/audit-log";
export const runtime = "nodejs";

export async function POST(request: Request) {
  const session = await auth();
  if (!session?.user?.id) return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  try {
    if (!(await isPlatformAdmin(session.user.id))) return NextResponse.json({ error: "Platform administrator access required." }, { status: 403 });
    const parsed = tenantAdminActionSchema.safeParse(await request.json() as unknown);
    if (!parsed.success) return NextResponse.json({ error: "Invalid tenant action.", issues: parsed.error.flatten() }, { status: 400 });
    await connectToDatabase();
    let tenant;
    if (parsed.data.action === "approve") tenant = await approveTenant(parsed.data.tenantId, session.user.id);
    else if (parsed.data.action === "suspend") tenant = await suspendTenant(parsed.data.tenantId, session.user.id, parsed.data.reason);
    else tenant = await reactivateTenant(parsed.data.tenantId);
    await AuditLog.create({
      tenantId: tenant._id,
      actorUserId: session.user.id,
      action: `tenant.${parsed.data.action}`,
      targetType: "tenant",
      targetId: tenant._id.toString(),
      reason: parsed.data.action === "suspend" ? parsed.data.reason : "",
    });
    return NextResponse.json({ tenant: { id: tenant._id.toString(), name: tenant.name, status: tenant.status } });
  } catch (error) {
    console.error("Platform tenant action failed:", error);
    return NextResponse.json({ error: error instanceof Error ? error.message : "Unable to update tenant." }, { status: 400 });
  }
}
