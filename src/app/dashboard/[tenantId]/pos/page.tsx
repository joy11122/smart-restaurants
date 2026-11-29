import { redirect, notFound } from "next/navigation";
import Link from "next/link";
import { auth } from "../../../../../auth";
import { getAuthorizedTenantMembership } from "@/lib/tenant-access";
import { connectToDatabase } from "@/lib/db";
import { Branch } from "@/models/branch";
import POSManager from "./pos-manager";

export default async function POSPage({ params }: { params: Promise<{ tenantId: string }> }) {
  const session = await auth();
  if (!session?.user?.id) redirect("/sign-in");
  const { tenantId } = await params;
  const access = await getAuthorizedTenantMembership(session.user.id, tenantId);
  if (!access) notFound();
  if (!["owner", "manager", "cashier"].includes(access.membership.role)) notFound();
  await connectToDatabase();
  const branches = await Branch.find({ tenantId, _id: { $in: access.membership.branchIds }, isActive: true })
    .sort({ isDefault: -1, name: 1 }).lean();
  const initialBranches = branches.map((item) => ({ id: String(item._id), name: item.name }));
  return <main className="dashboard-shell"><header className="dashboard-header"><Link className="brand" href="/dashboard">Smart Restaurants</Link><nav className="header-actions" aria-label="Restaurant navigation"><Link className="button-secondary" href={`/dashboard/${tenantId}/orders`}>Orders</Link><Link className="button-secondary" href={`/dashboard/${tenantId}/setup`}>Setup</Link>{access.membership.role === "owner" && <Link className="button-secondary" href={`/dashboard/${tenantId}/payments`}>Payment settings</Link>}</nav></header><section className="dashboard-content pos-content"><p className="eyebrow">RESTAURANT OPERATIONS</p><h1>Point of sale</h1><p className="muted">Review open table checks, apply discounts, accept split payments and print receipts.</p><POSManager tenantId={tenantId} branches={initialBranches} /></section></main>;
}
