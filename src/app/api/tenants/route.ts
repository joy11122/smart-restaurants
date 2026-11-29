import { NextResponse } from "next/server";
import { auth } from "../../../../auth";
import { connectToDatabase } from "@/lib/db";
import { provisionTenant } from "@/services/tenant-provisioning";
import { createTenantSchema } from "@/validations/tenant";
export const runtime = "nodejs";
export async function POST(request: Request) {
  const session = await auth();
  if (!session?.user?.id) return NextResponse.json({ error: "Sign in to create a restaurant workspace." }, { status: 401 });
  try {
    const body: unknown = await request.json();
    const parsed = createTenantSchema.safeParse(body);
    if (!parsed.success) return NextResponse.json({ error: "Please check the restaurant details.", issues: parsed.error.flatten() }, { status: 400 });
    await connectToDatabase();
    return NextResponse.json(await provisionTenant(parsed.data, session.user.id), { status: 201 });
  } catch (error) {
    if (typeof error === "object" && error !== null && "code" in error && error.code === 11000) return NextResponse.json({ error: "That restaurant URL is already in use. Choose another." }, { status: 409 });
    console.error("Tenant creation failed:", error);
    return NextResponse.json({ error: "Could not create the restaurant workspace." }, { status: 500 });
  }
}
