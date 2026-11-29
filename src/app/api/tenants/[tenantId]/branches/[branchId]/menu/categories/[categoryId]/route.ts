import { NextResponse } from "next/server";
import mongoose from "mongoose";
import { auth } from "../../../../../../../../../../auth";
import { connectToDatabase } from "@/lib/db";
import { getAuthorizedTenantMembership } from "@/lib/tenant-access";
import { MenuCategory } from "@/models/menu-category";
import { MenuItem } from "@/models/menu-item";
import { updateMenuCategorySchema } from "@/validations/menu";
type Context = { params: Promise<{ tenantId: string; branchId: string; categoryId: string }> };
export async function PATCH(request: Request, { params }: Context) {
  const session = await auth();
  if (!session?.user?.id) return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  try {
    const { tenantId, branchId, categoryId } = await params;
    if (!mongoose.isValidObjectId(categoryId)) return NextResponse.json({ error: "Invalid category." }, { status: 400 });
    const access = await getAuthorizedTenantMembership(session.user.id, tenantId, branchId);
    if (!access || !["owner","manager"].includes(access.membership.role)) return NextResponse.json({ error: "Menu manager access required." }, { status: 403 });
    const parsed = updateMenuCategorySchema.safeParse(await request.json() as unknown);
    if (!parsed.success) return NextResponse.json({ error: "Invalid category details.", issues: parsed.error.flatten() }, { status: 400 });
    await connectToDatabase();
    const category = await MenuCategory.findOneAndUpdate({ _id: categoryId, tenantId, branchId }, { $set: parsed.data }, { new: true, runValidators: true }).lean();
    if (!category) return NextResponse.json({ error: "Category not found." }, { status: 404 });
    return NextResponse.json({ category });
  } catch (error) {
    if (typeof error === "object" && error !== null && "code" in error && error.code === 11000) return NextResponse.json({ error: "A category with this slug already exists." }, { status: 409 });
    console.error("Menu category update failed:", error); return NextResponse.json({ error: "Unable to update category." }, { status: 500 });
  }
}
export async function DELETE(_request: Request, { params }: Context) {
  const session = await auth();
  if (!session?.user?.id) return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  try {
    const { tenantId, branchId, categoryId } = await params;
    if (!mongoose.isValidObjectId(categoryId)) return NextResponse.json({ error: "Invalid category." }, { status: 400 });
    const access = await getAuthorizedTenantMembership(session.user.id, tenantId, branchId);
    if (!access || access.membership.role !== "owner") return NextResponse.json({ error: "Only owners can delete categories." }, { status: 403 });
    await connectToDatabase();
    const [count] = await Promise.all([
      MenuItem.countDocuments({ tenantId, branchId, categoryId }),
    ]);
    if (count) return NextResponse.json({ error: "Move or delete the category's menu items first." }, { status: 409 });
    const result = await MenuCategory.deleteOne({ _id: categoryId, tenantId, branchId });
    if (!result.deletedCount) return NextResponse.json({ error: "Category not found." }, { status: 404 });
    return NextResponse.json({ success: true });
  } catch (error) { console.error("Menu category deletion failed:", error); return NextResponse.json({ error: "Unable to delete category." }, { status: 500 }); }
}
