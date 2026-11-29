import { NextResponse } from "next/server";
import { auth } from "../../../../../../auth";
import { connectToDatabase } from "@/lib/db";
import { isPlatformAdmin } from "@/lib/authz";
import { AuditLog } from "@/models/audit-log";
export const runtime = "nodejs";

export async function GET() {
  const session = await auth();
  if (!session?.user?.id) return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  if (!(await isPlatformAdmin(session.user.id))) return NextResponse.json({ error: "Platform administrator access required." }, { status: 403 });
  await connectToDatabase();
  const logs = await AuditLog.find({}).sort({ createdAt: -1 }).limit(100)
    .populate("actorUserId", "name email").lean();
  return NextResponse.json({ logs: logs.map((log) => {
    const actor = log.actorUserId as unknown as { name?: string; email?: string } | null;
    return {
      id: log._id.toString(), action: log.action, targetType: log.targetType,
      targetId: log.targetId, reason: log.reason, createdAt: log.createdAt,
      actor: actor?.email ? { name: actor.name ?? "", email: actor.email } : null,
    };
  }) });
}
