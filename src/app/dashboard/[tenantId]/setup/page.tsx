import WorkspaceHeader from "@/components/workspace-header";
import { redirect, notFound } from "next/navigation";
import Link from "next/link";
import { auth } from "../../../../../auth";
import { getAuthorizedTenantMembership } from "@/lib/tenant-access";
import { connectToDatabase } from "@/lib/db";
import { Branch } from "@/models/branch";
import { RestaurantTable } from "@/models/restaurant-table";
import BranchSetupManager from "./setup-manager";

export default async function RestaurantSetupPage({ params }: { params: Promise<{ tenantId: string }> }) {
  const session = await auth();
  if (!session?.user?.id) redirect("/sign-in");
  const { tenantId } = await params;
  const access = await getAuthorizedTenantMembership(session.user.id, tenantId);
  if (!access) notFound();
  await connectToDatabase();
  const branches = await Branch.find({ tenantId, _id: { $in: access.membership.branchIds } }).sort({ isDefault: -1, createdAt: 1 }).lean();
  const branchIds = branches.map((branch) => branch._id);
  const tables = await RestaurantTable.find({ tenantId, branchId: { $in: branchIds } }).select("+qrToken").sort({ section: 1, name: 1 }).lean();
  const initialBranches = branches.map((branch) => ({
    id: String(branch._id), name: branch.name, slug: branch.slug, address: branch.address, city: branch.city,
    phone: branch.phone ?? "", isDefault: branch.isDefault, isActive: branch.isActive,
    timezone: branch.timezone ?? "Asia/Dhaka", serviceChargePercent: branch.serviceChargePercent ?? 0,
    vatPercent: branch.vatPercent ?? 0, receiptFooter: branch.receiptFooter ?? "",
  }));
  const initialTables = tables.map((table) => ({
    id: String(table._id), branchId: String(table.branchId), name: table.name, section: table.section,
    capacity: table.capacity, status: table.status, qrUrl: ["owner", "manager"].includes(access.membership.role) ? `${process.env.NEXT_PUBLIC_APP_URL ?? ""}/q/${table.qrToken}` : "",
  }));
  return <main className="dashboard-shell"><WorkspaceHeader tenantId={tenantId} role={access.membership.role} /><section className="dashboard-content"><header className="setup-page-heading"><div><p className="eyebrow">RESTAURANT WORKSPACE</p><h1>Manage restaurant</h1><p className="muted">Manage your branches, location details, tax settings and dining areas from one place.</p></div><nav className="setup-page-actions" aria-label="Restaurant management shortcuts"><Link className="workspace-action" href={`/dashboard/${tenantId}/menu`}>Manage menu <span aria-hidden="true">↗</span></Link><Link className="workspace-action" href={`/dashboard/${tenantId}/orders`}>Orders & tables <span aria-hidden="true">↗</span></Link><Link className="workspace-action" href={`/dashboard/${tenantId}/billing`}>Plan & usage <span aria-hidden="true">↗</span></Link></nav></header><BranchSetupManager tenantId={tenantId} role={access.membership.role} initialBranches={initialBranches} initialTables={initialTables} /></section></main>;
}
