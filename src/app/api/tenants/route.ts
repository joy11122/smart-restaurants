import { NextResponse } from "next/server";
import { auth } from "../../../../auth";
import { connectToDatabase } from "@/lib/db";
import { provisionTenant } from "@/services/tenant-provisioning";
import { createTenantSchema } from "@/validations/tenant";
import { checkRateLimit } from "@/lib/rate-limit";
import { rateLimitResponse } from "@/lib/http";
import { logServerError } from "@/lib/server-logger";
export const runtime = "nodejs";
export async function POST(request: Request) {
  const session = await auth();
  if (!session?.user?.id) return NextResponse.json({ error: "Sign in to create a restaurant workspace." }, { status: 401 });
  try {
    const rate = await checkRateLimit(`tenant-create:${session.user.id}`, 3, 60 * 60 * 1000);
    if (!rate.allowed) return rateLimitResponse(rate.resetAt);
    const body: unknown = await request.json();
    const parsed = createTenantSchema.safeParse(body);
    if (!parsed.success) return NextResponse.json({ error: "Please check the restaurant details.", issues: parsed.error.flatten() }, { status: 400 });
    await connectToDatabase();
    return NextResponse.json(await provisionTenant(parsed.data, session.user.id), { status: 201 });
  } catch (error) {
    if (typeof error === "object" && error !== null && "code" in error && error.code === 11000) return NextResponse.json({ error: "That restaurant URL is already in use. Choose another." }, { status: 409 });
    logServerError("tenant.create.failed", error, { route: "/api/tenants", method: "POST" });
    return NextResponse.json({ error: "Could not create the restaurant workspace." }, { status: 500 });
  }
}