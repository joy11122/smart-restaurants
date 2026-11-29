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
    const rate = await checkRateLimit(`verify-request:${ip}`, 5, 60 * 60 * 1000);
    if (!rate.allowed) return rateLimitResponse(rate.resetAt);
    const parsed = emailSchema.safeParse(await request.json() as unknown);
    if (!parsed.success) return NextResponse.json({ error: "Enter a valid email address." }, { status: 400 });
    await connectToDatabase();
    const email = parsed.data.email.toLowerCase();
    const user = await User.findOne({ email }).select("name email emailVerified");
    if (user && !user.emailVerified) {
      const token = await createAuthToken(user._id.toString(), "email_verification", 30 * 60 * 1000);
      const origin = process.env.NEXT_PUBLIC_APP_URL || new URL(request.url).origin;
      await sendAuthEmail({ to: email, subject: "Verify your Smart Restaurants account", html: `<p>Hello,</p><p><a href="${origin}/api/auth/verify-email?token=${token}">Verify your email address</a></p><p>This link expires in 30 minutes.</p>` });
    }
    return NextResponse.json({ message: "If the account needs verification, an email will be sent shortly." });
  } catch (error) {
    logServerError("auth.email_verification.request.failed", error, { route: "/api/auth/request-verification", method: "POST" });
    return NextResponse.json({ error: "Unable to process the request right now." }, { status: 500 });
  }
}