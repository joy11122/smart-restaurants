import { redirect, notFound } from "next/navigation";
import Link from "next/link";
import { auth } from "../../../../../auth";
import { getAuthorizedTenantMembership } from "@/lib/tenant-access";
import { connectToDatabase } from "@/lib/db";
import { Branch } from "@/models/branch";
import OrdersManager from "./orders-manager";

export default async function OrdersPage({ params }: { params: Promise<{ tenantId: string }> }) {
  const session = await auth();
  if (!session?.user?.id) redirect("/sign-in");
  const { tenantId } = await params;
  const access = await getAuthorizedTenantMembership(session.user.id, tenantId);
  if (!access) notFound();
  await connectToDatabase();
  const branches = await Branch.find({ tenantId, _id: { $in: access.membership.branchIds }, isActive: true }).sort({ isDefault: -1, name: 1 }).lean();
  const initialBranches = branches.map((branch) => ({ id: String(branch._id), name: branch.name }));
  return <main className="dashboard-shell"><header className="dashboard-header"><Link className="brand" href="/dashboard">Smart Restaurants</Link><nav className="header-actions" aria-label="Restaurant navigation">{["owner", "manager"].includes(access.membership.role) && <Link className="button-secondary" href={`/dashboard/${tenantId}/customers`}>Guests</Link>}{["owner", "manager", "cashier"].includes(access.membership.role) && <Link className="button-secondary" href={`/dashboard/${tenantId}/pos`}>Point of sale</Link>}<Link className="button-secondary" href={`/dashboard/${tenantId}/kitchen`}>Kitchen display</Link><Link className="button-secondary" href={`/dashboard/${tenantId}/setup`}>Restaurant setup</Link></nav></header><section className="dashboard-content"><p className="eyebrow">RESTAURANT OPERATIONS</p><h1>Orders & table sessions</h1><p className="muted">Review incoming QR orders, move them through the kitchen, and close tables after all orders are served.</p><OrdersManager tenantId={tenantId} role={access.membership.role} branches={initialBranches} /></section></main>;
}
