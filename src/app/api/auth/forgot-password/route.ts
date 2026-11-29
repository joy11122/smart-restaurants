import { NextResponse } from "next/server";
import { connectToDatabase } from "@/lib/db";
import { User } from "@/models/user";
import { emailSchema } from "@/validations/auth";
import { checkRateLimit } from "@/lib/rate-limit";
import { rateLimitResponse } from "@/lib/http";
import { createAuthToken } from "@/lib/auth-tokens";
import { sendAuthEmail } from "@/lib/auth-email";
import { logServerError } from "@/lib/server-logger";
export const runtime = "nodejs";
export async function POST(request: Request) {
  try {
    const ip = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "unknown";
    const rate = await checkRateLimit(`password-reset:${ip}`, 5, 60 * 60 * 1000);
    if (!rate.allowed) return rateLimitResponse(rate.resetAt);
    const parsed = emailSchema.safeParse(await request.json() as unknown);
    if (!parsed.success) return NextResponse.json({ error: "Enter a valid email address." }, { status: 400 });
    await connectToDatabase();
    const user = await User.findOne({ email: parsed.data.email.toLowerCase() }).select("email emailVerified");
    if (user?.emailVerified) {
      const token = await createAuthToken(user._id.toString(), "password_reset", 30 * 60 * 1000);
      const origin = process.env.NEXT_PUBLIC_APP_URL || new URL(request.url).origin;
      await sendAuthEmail({ to: user.email, subject: "Reset your Smart Restaurants password", html: `<p><a href="${origin}/reset-password?token=${token}">Reset your password</a></p><p>This link expires in 30 minutes.</p>` });
    }
    return NextResponse.json({ message: "If a verified account exists, a reset link will be sent shortly." });
  } catch (error) {
    logServerError("auth.password_reset.request.failed", error, { route: "/api/auth/forgot-password", method: "POST" });
    return NextResponse.json({ error: "Unable to process the request right now." }, { status: 500 });
  }
}