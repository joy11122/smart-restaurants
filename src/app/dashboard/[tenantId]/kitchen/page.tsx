import { redirect, notFound } from "next/navigation";
import Link from "next/link";
import { auth } from "../../../../../auth";
import { getAuthorizedTenantMembership } from "@/lib/tenant-access";
import { connectToDatabase } from "@/lib/db";
import { Branch } from "@/models/branch";
import { canAccessKitchenDisplay } from "@/lib/kitchen-queue";
import KitchenDisplay from "./kitchen-display";

export default async function KitchenPage({ params }: { params: Promise<{ tenantId: string }> }) {
  const session = await auth();
  if (!session?.user?.id) redirect("/sign-in");
  const { tenantId } = await params;
  const access = await getAuthorizedTenantMembership(session.user.id, tenantId);
  if (!access) notFound();
  if (!canAccessKitchenDisplay(access.membership.role)) notFound();

  await connectToDatabase();
  const branches = await Branch.find({
    tenantId,
    _id: { $in: access.membership.branchIds },
    isActive: true,
  }).sort({ isDefault: -1, name: 1 }).lean();
  const initialBranches = branches.map((branch) => ({ id: String(branch._id), name: branch.name }));

  return <main className="dashboard-shell kitchen-shell">
    <header className="dashboard-header">
      <Link className="brand" href="/dashboard">Smart Restaurants</Link>
      <nav className="header-actions" aria-label="Restaurant navigation">
        <Link className="button-secondary" href={`/dashboard/${tenantId}/orders`}>Orders</Link>
        <Link className="button-secondary" href={`/dashboard/${tenantId}/setup`}>Setup</Link>
      </nav>
    </header>
    <section className="dashboard-content kitchen-content">
      <p className="eyebrow">RESTAURANT OPERATIONS</p>
      <h1>Kitchen display</h1>
      <p className="muted">A live view of incoming and in-progress orders for your selected branch.</p>
      <KitchenDisplay tenantId={tenantId} role={access.membership.role} branches={initialBranches} />
    </section>
  </main>;
}
