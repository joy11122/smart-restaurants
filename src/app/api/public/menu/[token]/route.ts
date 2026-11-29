import { NextResponse } from "next/server";
import { getPublicTableByToken } from "@/lib/public-table";
import { MenuCategory } from "@/models/menu-category";
import { MenuItem } from "@/models/menu-item";
import { logServerError } from "@/lib/server-logger";

export const runtime = "nodejs";

export async function GET(_request: Request, { params }: { params: Promise<{ token: string }> }) {
  try {
    const { token } = await params;
    const context = await getPublicTableByToken(token);
    if (!context) return NextResponse.json({ error: "This table QR code is invalid or unavailable." }, { status: 404 });
    const categories = await MenuCategory.find({ tenantId: context.table.tenantId, branchId: context.table.branchId, isActive: true })
      .select("_id name description sortOrder").sort({ sortOrder: 1, createdAt: 1 }).lean();
    const items = await MenuItem.find({ tenantId: context.table.tenantId, branchId: context.table.branchId, isAvailable: true, categoryId: { $in: categories.map((category) => category._id) } })
      .select("_id categoryId name description price imageUrl dietaryTags modifierGroups sortOrder")
      .sort({ sortOrder: 1, createdAt: 1 }).lean();
    return NextResponse.json({
      restaurant: { name: context.tenant.name, currency: context.tenant.currency },
      branch: { name: context.branch.name },
      table: { name: context.table.name },
      categories,
      items,
    }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    logServerError("public_menu.load.failed", error, { route: "/api/public/menu/:token", method: "GET" });
    return NextResponse.json({ error: "Unable to load this menu right now." }, { status: 500 });
  }
}