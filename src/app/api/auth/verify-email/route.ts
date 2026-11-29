import { NextResponse } from "next/server";
import { connectToDatabase } from "@/lib/db";
import { consumeAuthToken } from "@/lib/auth-tokens";
import { User } from "@/models/user";
import { AuthToken } from "@/models/auth-token";
export const runtime = "nodejs";
export async function GET(request: Request) {
  const tokenValue = new URL(request.url).searchParams.get("token") ?? "";
  try {
    await connectToDatabase();
    const token = await consumeAuthToken(tokenValue, "email_verification");
    if (!token) return NextResponse.redirect(new URL("/sign-in?verified=invalid", request.url));
    await User.findByIdAndUpdate(token.userId, { $set: { emailVerified: new Date() } });
    await AuthToken.deleteMany({ userId: token.userId, purpose: "email_verification" });
    return NextResponse.redirect(new URL("/sign-in?verified=success", request.url));
  } catch (error) {
    console.error("Email verification failed:", error);
    return NextResponse.redirect(new URL("/sign-in?verified=error", request.url));
  }
}
