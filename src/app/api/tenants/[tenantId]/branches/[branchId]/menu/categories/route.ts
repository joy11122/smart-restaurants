import { NextResponse } from "next/server";
import mongoose from "mongoose";
import { auth } from "../../../../../../../../../auth";
import { connectToDatabase } from "@/lib/db";
import { getAuthorizedTenantMembership } from "@/lib/tenant-access";
import { MenuCategory } from "@/models/menu-category";
import { createMenuCategorySchema } from "@/validations/menu";

export const runtime = "nodejs";
type Context = { params: Promise<{ tenantId: string; branchId: string }> };
export async function GET(_request: Request, { params }: Context) {
  const session = await auth();
  if (!session?.user?.id) return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  try {
    const { tenantId, branchId } = await params;
    const access = await getAuthorizedTenantMembership(session.user.id, tenantId, branchId);
    if (!access) return NextResponse.json({ error: "Branch access denied." }, { status: 403 });
    await connectToDatabase();
    const categories = await MenuCategory.find({ tenantId, branchId }).sort({ sortOrder: 1, createdAt: 1 }).lean();
    return NextResponse.json({ categories });
  } catch (error) { console.error("Menu category listing failed:", error); return NextResponse.json({ error: "Unable to load categories." }, { status: 500 }); }
}
export async function POST(request: Request, { params }: Context) {
  const session = await auth();
  if (!session?.user?.id) return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  try {
    const { tenantId, branchId } = await params;
    const access = await getAuthorizedTenantMembership(session.user.id, tenantId, branchId);
    if (!access || !["owner","manager"].includes(access.membership.role)) return NextResponse.json({ error: "Menu manager access required." }, { status: 403 });
    const parsed = createMenuCategorySchema.safeParse(await request.json() as unknown);
    if (!parsed.success) return NextResponse.json({ error: "Invalid category details.", issues: parsed.error.flatten() }, { status: 400 });
    await connectToDatabase();
    const category = await MenuCategory.create({ ...parsed.data, tenantId: new mongoose.Types.ObjectId(tenantId), branchId: new mongoose.Types.ObjectId(branchId) });
    return NextResponse.json({ category }, { status: 201 });
  } catch (error) {
    if (typeof error === "object" && error !== null && "code" in error && error.code === 11000) return NextResponse.json({ error: "A category with this URL slug already exists." }, { status: 409 });
    console.error("Menu category creation failed:", error); return NextResponse.json({ error: "Unable to create category." }, { status: 500 });
  }
}
