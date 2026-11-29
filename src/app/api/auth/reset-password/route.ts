import { NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { connectToDatabase } from "@/lib/db";
import { resetPasswordSchema } from "@/validations/auth";
import { consumeAuthToken } from "@/lib/auth-tokens";
import { User } from "@/models/user";
import { AuthToken } from "@/models/auth-token";
import { checkRateLimit } from "@/lib/rate-limit";
import { rateLimitResponse } from "@/lib/http";
import { logServerError } from "@/lib/server-logger";
export const runtime = "nodejs";
export async function POST(request: Request) {
  try {
    const ip = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "unknown";
    const rate = await checkRateLimit(`password-reset-submit:${ip}`, 10, 60 * 60 * 1000);
    if (!rate.allowed) return rateLimitResponse(rate.resetAt);
    const parsed = resetPasswordSchema.safeParse(await request.json() as unknown);
    if (!parsed.success) return NextResponse.json({ error: "Password or reset link is invalid." }, { status: 400 });
    await connectToDatabase();
    const token = await consumeAuthToken(parsed.data.token, "password_reset");
    if (!token) return NextResponse.json({ error: "This reset link is invalid or expired." }, { status: 400 });
    const passwordHash = await bcrypt.hash(parsed.data.password, 12);
    await User.findByIdAndUpdate(token.userId, { $set: { passwordHash } });
    await AuthToken.deleteMany({ userId: token.userId, purpose: "password_reset" });
    return NextResponse.json({ message: "Password updated. You can now sign in." });
  } catch (error) {
    logServerError("auth.password_reset.submit.failed", error, { route: "/api/auth/reset-password", method: "POST" });
    return NextResponse.json({ error: "Unable to reset the password right now." }, { status: 500 });
  }
}