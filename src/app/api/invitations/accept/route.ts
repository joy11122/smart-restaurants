import { NextResponse } from "next/server";
import mongoose from "mongoose";
import { createHash } from "node:crypto";
import { auth } from "../../../../../auth";
import { connectToDatabase } from "@/lib/db";
import { acceptInvitationSchema } from "@/validations/invitation";
import { StaffInvitation } from "@/models/staff-invitation";
import { Membership } from "@/models/membership";
import { Tenant } from "@/models/tenant";
import { AuditLog } from "@/models/audit-log";
import { logServerError } from "@/lib/server-logger";
export const runtime = "nodejs";
export async function POST(request: Request) {
  const session = await auth();
  if (!session?.user?.id || !session.user.email) return NextResponse.json({ error: "Sign in before accepting an invitation." }, { status: 401 });
  try {
    const parsed = acceptInvitationSchema.safeParse(await request.json() as unknown);
    if (!parsed.success) return NextResponse.json({ error: "Invitation link is invalid." }, { status: 400 });
    await connectToDatabase();
    const tokenHash = createHash("sha256").update(parsed.data.token).digest("hex");
    type InvitationRecord = { _id: mongoose.Types.ObjectId; email: string; tenantId: mongoose.Types.ObjectId; role: "manager" | "kitchen" | "cashier" | "waiter"; branchIds: mongoose.Types.ObjectId[] };
    const invitation = await StaffInvitation.findOne({ tokenHash, expiresAt: { $gt: new Date() } }).lean() as unknown as InvitationRecord | null;
    if (!invitation) return NextResponse.json({ error: "This invitation is invalid or expired." }, { status: 400 });
    if (invitation.email.toLowerCase() !== session.user.email.toLowerCase()) return NextResponse.json({ error: "Sign in with the email address that received this invitation." }, { status: 403 });
    const tenant = await Tenant.findOne({ _id: invitation.tenantId, status: { $in: ["trialing", "active"] } }).select("_id").lean();
    if (!tenant) return NextResponse.json({ error: "This workspace is not accepting invitations." }, { status: 403 });
    const dbSession = await mongoose.startSession();
    try {
      await dbSession.withTransaction(async () => {
        const claimed = await StaffInvitation.findOneAndDelete({ _id: invitation._id, tokenHash, expiresAt: { $gt: new Date() } }, { session: dbSession });
        if (!claimed) throw new Error("Invitation has already been used.");
        const existing = await Membership.findOne({ tenantId: invitation.tenantId, userId: session.user.id }).session(dbSession);
        if (existing?.status === "active") throw new Error("You are already a member of this workspace.");
        if (existing) {
          existing.role = invitation.role;
          existing.branchIds = invitation.branchIds;
          existing.status = "active";
          await existing.save({ session: dbSession });
        } else {
          await Membership.create([{ tenantId: invitation.tenantId, userId: session.user.id, role: invitation.role, branchIds: invitation.branchIds, status: "active" }], { session: dbSession });
        }
        await AuditLog.create([{ tenantId: invitation.tenantId, actorUserId: session.user.id, action: "staff.invitation.accepted", targetType: "membership", targetId: session.user.id, metadata: { role: invitation.role } }], { session: dbSession });
      });
    } finally { await dbSession.endSession(); }
    return NextResponse.json({ message: "Invitation accepted.", tenantId: invitation.tenantId.toString() });
  } catch (error) {
    logServerError("invitation.accept.failed", error, { route: "/api/invitations/accept", method: "POST" });
    return NextResponse.json({ error: "Unable to accept this invitation. It may be expired, already used, or unavailable." }, { status: 400 });
  }
}