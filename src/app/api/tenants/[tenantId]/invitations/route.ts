import { NextResponse } from "next/server";
import { randomBytes, createHash } from "node:crypto";
import { auth } from "../../../../../../auth";
import { connectToDatabase } from "@/lib/db";
import { getAuthorizedTenantMembership } from "@/lib/tenant-access";
import { Branch } from "@/models/branch";
import { createStaffInvitationWithinPlan } from "@/lib/subscription-access";
import { Membership } from "@/models/membership";
import { User } from "@/models/user";
import { inviteStaffSchema } from "@/validations/invitation";
import { checkRateLimit } from "@/lib/rate-limit";
import { rateLimitResponse } from "@/lib/http";
import { sendAuthEmail } from "@/lib/auth-email";
import { logServerError } from "@/lib/server-logger";
export const runtime = "nodejs";
export async function POST(request: Request, { params }: { params: Promise<{ tenantId: string }> }) {
  const session = await auth();
  if (!session?.user?.id) return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  try {
    const { tenantId } = await params;
    const access = await getAuthorizedTenantMembership(session.user.id, tenantId);
    if (!access || !["owner", "manager"].includes(access.membership.role)) return NextResponse.json({ error: "You cannot invite staff to this workspace." }, { status: 403 });
    const rate = await checkRateLimit(`staff-invite:${tenantId}:${session.user.id}`, 10, 60 * 60 * 1000);
    if (!rate.allowed) return rateLimitResponse(rate.resetAt);
    const parsed = inviteStaffSchema.safeParse(await request.json() as unknown);
    if (!parsed.success) return NextResponse.json({ error: "Check the invitation details.", issues: parsed.error.flatten() }, { status: 400 });
    if (access.membership.role === "manager" && parsed.data.role === "manager") return NextResponse.json({ error: "Managers can invite operational staff only." }, { status: 403 });
    if (access.membership.role === "manager" && parsed.data.branchIds.some((id) => !access.membership.branchIds.some((allowed) => allowed.toString() === id))) return NextResponse.json({ error: "You can invite staff only to your assigned branches." }, { status: 403 });
    await connectToDatabase();
    const branchIds = parsed.data.branchIds;
    const validBranches = await Branch.countDocuments({ _id: { $in: branchIds }, tenantId, isActive: true });
    if (validBranches !== branchIds.length) return NextResponse.json({ error: "One or more branches are invalid or inactive." }, { status: 400 });
    const email = parsed.data.email.toLowerCase();
    const invitedUser = await User.findOne({ email }).select("_id");
    if (invitedUser && await Membership.exists({ tenantId, userId: invitedUser._id, status: "active" })) return NextResponse.json({ error: "This person is already a workspace member." }, { status: 409 });
    const token = randomBytes(32).toString("hex");
    const tokenHash = createHash("sha256").update(token).digest("hex");
    await createStaffInvitationWithinPlan({ tenantId, email, role: parsed.data.role, branchIds, invitedBy: session.user.id, tokenHash, expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000) });
    const origin = process.env.NEXT_PUBLIC_APP_URL || new URL(request.url).origin;
    const emailSent = await sendAuthEmail({ to: email, subject: "You are invited to Smart Restaurants", html: `<p>You have been invited as ${parsed.data.role}.</p><p><a href="${origin}/accept-invitation?token=${token}">Accept invitation</a></p><p>This invitation expires in 7 days.</p>` });
    return NextResponse.json({ message: "Invitation created.", emailSent }, { status: 201 });
  } catch (error) {
    if (error instanceof Error && /plan|trial|subscription|quota|staff/i.test(error.message)) return NextResponse.json({ error: error.message }, { status: 403 });
    logServerError("invitation.create.failed", error, { route: "/api/tenants/:tenantId/invitations", method: "POST" });
    return NextResponse.json({ error: "Unable to create the invitation." }, { status: 500 });
  }
}
