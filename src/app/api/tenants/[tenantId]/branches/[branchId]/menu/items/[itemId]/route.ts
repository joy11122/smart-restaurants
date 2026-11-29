import { NextResponse } from "next/server";
import mongoose from "mongoose";
import { auth } from "../../../../../../../../../../auth";
import { connectToDatabase } from "@/lib/db";
import { getAuthorizedTenantMembership } from "@/lib/tenant-access";
import { MenuCategory } from "@/models/menu-category";
import { MenuItem } from "@/models/menu-item";
import { updateMenuItemSchema } from "@/validations/menu";
type Context = { params: Promise<{ tenantId: string; branchId: string; itemId: string }> };
export async function PATCH(request: Request, { params }: Context) {
  const session = await auth();
  if (!session?.user?.id) return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  try {
    const { tenantId, branchId, itemId } = await params;
    if (!mongoose.isValidObjectId(itemId)) return NextResponse.json({ error: "Invalid menu item." }, { status: 400 });
    const access = await getAuthorizedTenantMembership(session.user.id, tenantId, branchId);
    if (!access || !["owner","manager"].includes(access.membership.role)) return NextResponse.json({ error: "Menu manager access required." }, { status: 403 });
    const parsed = updateMenuItemSchema.safeParse(await request.json() as unknown);
    if (!parsed.success) return NextResponse.json({ error: "Invalid menu item details.", issues: parsed.error.flatten() }, { status: 400 });
    await connectToDatabase();
    if (parsed.data.categoryId) {
      const category = await MenuCategory.findOne({ _id: parsed.data.categoryId, tenantId, branchId }).select("_id").lean();
      if (!category) return NextResponse.json({ error: "Choose a category in this branch." }, { status: 400 });
    }
    const item = await MenuItem.findOneAndUpdate({ _id: itemId, tenantId, branchId }, { $set: parsed.data }, { new: true, runValidators: true }).lean();
    if (!item) return NextResponse.json({ error: "Menu item not found." }, { status: 404 });
    return NextResponse.json({ item });
  } catch (error) { console.error("Menu item update failed:", error); return NextResponse.json({ error: "Unable to update menu item." }, { status: 500 }); }
}
export async function DELETE(_request: Request, { params }: Context) {
  const session = await auth();
  if (!session?.user?.id) return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  try {
    const { tenantId, branchId, itemId } = await params;
    if (!mongoose.isValidObjectId(itemId)) return NextResponse.json({ error: "Invalid menu item." }, { status: 400 });
    const access = await getAuthorizedTenantMembership(session.user.id, tenantId, branchId);
    if (!access || !["owner","manager"].includes(access.membership.role)) return NextResponse.json({ error: "Menu manager access required." }, { status: 403 });
    await connectToDatabase();
    const result = await MenuItem.deleteOne({ _id: itemId, tenantId, branchId });
    if (!result.deletedCount) return NextResponse.json({ error: "Menu item not found." }, { status: 404 });
    return NextResponse.json({ success: true });
  } catch (error) { console.error("Menu item deletion failed:", error); return NextResponse.json({ error: "Unable to delete menu item." }, { status: 500 }); }
}
