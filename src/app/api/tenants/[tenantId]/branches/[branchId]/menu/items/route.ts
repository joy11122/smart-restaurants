import { NextResponse } from "next/server";
import mongoose from "mongoose";
import { auth } from "../../../../../../../../../auth";
import { connectToDatabase } from "@/lib/db";
import { getAuthorizedTenantMembership } from "@/lib/tenant-access";
import { MenuCategory } from "@/models/menu-category";
import { MenuItem } from "@/models/menu-item";
import { createMenuItemWithinPlan } from "@/lib/subscription-access";
import { createMenuItemSchema } from "@/validations/menu";
import { logServerError } from "@/lib/server-logger";
type Context = { params: Promise<{ tenantId: string; branchId: string }> };

export async function GET(_request: Request, { params }: Context) {
  const session = await auth();
  if (!session?.user?.id) return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  try {
    const { tenantId, branchId } = await params;
    const access = await getAuthorizedTenantMembership(session.user.id, tenantId, branchId);
    if (!access) return NextResponse.json({ error: "Branch access denied." }, { status: 403 });
    await connectToDatabase();
    const items = await MenuItem.find({ tenantId, branchId }).sort({ categoryId: 1, sortOrder: 1, createdAt: 1 }).lean();
    return NextResponse.json({ items });
  } catch (error) {
    logServerError("menu.items.list.failed", error, { route: "/api/tenants/:tenantId/branches/:branchId/menu/items", method: "GET" });
    return NextResponse.json({ error: "Unable to load menu items." }, { status: 500 });
  }
}

export async function POST(request: Request, { params }: Context) {
  const session = await auth();
  if (!session?.user?.id) return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  try {
    const { tenantId, branchId } = await params;
    const access = await getAuthorizedTenantMembership(session.user.id, tenantId, branchId);
    if (!access || !["owner", "manager"].includes(access.membership.role)) return NextResponse.json({ error: "Menu manager access required." }, { status: 403 });
    const parsed = createMenuItemSchema.safeParse(await request.json() as unknown);
    if (!parsed.success) return NextResponse.json({ error: "Invalid menu item details.", issues: parsed.error.flatten() }, { status: 400 });
    await connectToDatabase();
    const category = await MenuCategory.findOne({ _id: parsed.data.categoryId, tenantId, branchId }).select("_id").lean();
    if (!category) return NextResponse.json({ error: "Choose a category in this branch." }, { status: 400 });
    const item = await createMenuItemWithinPlan(tenantId, branchId, {
      ...parsed.data,
      categoryId: new mongoose.Types.ObjectId(parsed.data.categoryId),
    });
    return NextResponse.json({ item }, { status: 201 });
  } catch (error) {
    if (typeof error === "object" && error !== null && "code" in error && error.code === 11000) return NextResponse.json({ error: "That menu item already exists." }, { status: 409 });
    if (error instanceof Error && /plan|trial|subscription|quota|menu item/i.test(error.message)) return NextResponse.json({ error: error.message }, { status: 403 });
    logServerError("menu.items.create.failed", error, { route: "/api/tenants/:tenantId/branches/:branchId/menu/items", method: "POST" });
    return NextResponse.json({ error: "Unable to create menu item." }, { status: 500 });
  }
}
