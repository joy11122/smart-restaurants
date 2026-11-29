import { NextResponse } from "next/server";

export function rateLimitResponse(resetAt: Date) {
  return NextResponse.json(
    { error: "Too many requests. Please try again shortly." },
    { status: 429, headers: { "Retry-After": String(Math.max(1, Math.ceil((resetAt.getTime() - Date.now()) / 1000))) } },
  );
}
