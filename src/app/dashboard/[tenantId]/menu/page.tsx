import { redirect, notFound } from "next/navigation";
import Link from "next/link";
import { auth } from "../../../../../auth";
import { getAuthorizedTenantMembership } from "@/lib/tenant-access";
import { connectToDatabase } from "@/lib/db";
import { Branch } from "@/models/branch";
import { MenuCategory } from "@/models/menu-category";
import { MenuItem } from "@/models/menu-item";
import MenuManager from "./menu-manager";
export default async function MenuPage({ params }: { params: Promise<{ tenantId: string }> }) {
  const session = await auth();
  if (!session?.user?.id) redirect("/sign-in");
  const { tenantId } = await params;
  const access = await getAuthorizedTenantMembership(session.user.id, tenantId);
  if (!access) notFound();
  await connectToDatabase();
  const branches = await Branch.find({ tenantId, _id: { $in: access.membership.branchIds }, isActive: true }).sort({ isDefault: -1, name: 1 }).lean();
  const branchIds = branches.map((b) => b._id);
  const [categories, items] = await Promise.all([
    MenuCategory.find({ tenantId, branchId: { $in: branchIds } }).sort({ sortOrder: 1 }).lean(),
    MenuItem.find({ tenantId, branchId: { $in: branchIds } }).sort({ sortOrder: 1 }).lean(),
  ]);
  const initialBranches = branches.map((b) => ({ id: String(b._id), name: b.name }));
  const initialCategories = categories.map((c) => ({ id: String(c._id), branchId: String(c.branchId), name: c.name, slug: c.slug, description: c.description ?? "", isActive: c.isActive }));
  const initialItems = items.map((i) => ({ id: String(i._id), branchId: String(i.branchId), categoryId: String(i.categoryId), name: i.name, description: i.description ?? "", price: i.price, isAvailable: i.isAvailable, dietaryTags: i.dietaryTags ?? [], kitchenStation: i.kitchenStation ?? "General", modifierGroups: i.modifierGroups ?? [] }));
  return <main className="dashboard-shell"><header className="dashboard-header"><Link className="brand" href="/dashboard">Smart Restaurants</Link><div className="header-actions"><Link className="button-secondary" href={`/dashboard/${tenantId}/orders`}>Orders</Link><Link className="button-secondary" href={`/dashboard/${tenantId}/setup`}>Restaurant setup</Link></div></header><section className="dashboard-content"><p className="eyebrow">RESTAURANT OPERATIONS</p><h1>Menu management</h1><p className="muted">Organize categories, menu items, pricing and availability by branch.</p><MenuManager tenantId={tenantId} role={access.membership.role} branches={initialBranches} initialCategories={initialCategories} initialItems={initialItems} /></section></main>;
}
