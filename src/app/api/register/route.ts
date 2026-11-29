import { NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { connectToDatabase } from "@/lib/db";
import { User } from "@/models/user";
import { registerSchema } from "@/validations/auth";
import { checkRateLimit } from "@/lib/rate-limit";
import { rateLimitResponse } from "@/lib/http";
import { createAuthToken } from "@/lib/auth-tokens";
import { sendAuthEmail } from "@/lib/auth-email";
import { logServerError } from "@/lib/server-logger";
export const runtime = "nodejs";
function escapeHtml(value: string) { return value.replace(/[&<>"']/g, (char) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[char] ?? char); }
export async function POST(request: Request) {
  try {
    const forwarded = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "unknown";
    const rate = await checkRateLimit(`register:${forwarded}`, 5, 60 * 60 * 1000);
    if (!rate.allowed) return rateLimitResponse(rate.resetAt);
    const parsed = registerSchema.safeParse(await request.json() as unknown);
    if (!parsed.success) return NextResponse.json({ error: "Please check your details.", issues: parsed.error.flatten() }, { status: 400 });
    await connectToDatabase();
    const email = parsed.data.email.toLowerCase();
    if (await User.exists({ email })) return NextResponse.json({ error: "An account with this email already exists." }, { status: 409 });
    const passwordHash = await bcrypt.hash(parsed.data.password, 12);
    const user = await User.create({ name: parsed.data.name, email, passwordHash, platformRole: "user", emailVerified: null });
    const token = await createAuthToken(user._id.toString(), "email_verification", 30 * 60 * 1000);
    const origin = process.env.NEXT_PUBLIC_APP_URL || new URL(request.url).origin;
    const verifyUrl = `${origin}/api/auth/verify-email?token=${token}`;
    const sent = await sendAuthEmail({ to: email, subject: "Verify your Smart Restaurants account", html: `<p>Hello ${escapeHtml(user.name)},</p><p>Verify your email to activate your account.</p><p><a href="${verifyUrl}">Verify email address</a></p><p>This link expires in 30 minutes.</p>` });
    return NextResponse.json({ user: { id: user._id.toString(), name: user.name, email }, verificationRequired: true, verificationEmailSent: sent }, { status: 201 });
  } catch (error) {
    if (typeof error === "object" && error !== null && "code" in error && error.code === 11000) return NextResponse.json({ error: "An account with this email already exists." }, { status: 409 });
    logServerError("auth.register.failed", error, { route: "/api/register", method: "POST" });
    return NextResponse.json({ error: "Unable to create your account right now." }, { status: 500 });
  }
}
