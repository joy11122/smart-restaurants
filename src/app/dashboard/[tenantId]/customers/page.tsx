import { redirect, notFound } from "next/navigation";
import Link from "next/link";
import { auth } from "../../../../../auth";
import { getAuthorizedTenantMembership } from "@/lib/tenant-access";
import CustomersManager from "./customers-manager";

export default async function CustomersPage({ params }: { params: Promise<{ tenantId: string }> }) {
  const session = await auth();
  if (!session?.user?.id) redirect("/sign-in");
  const { tenantId } = await params;
  const access = await getAuthorizedTenantMembership(session.user.id, tenantId);
  if (!access) notFound();
  if (!["owner", "manager"].includes(access.membership.role)) notFound();

  return <main className="dashboard-shell">
    <header className="dashboard-header">
      <Link className="brand" href="/dashboard">Smart Restaurants</Link>
      <nav className="header-actions" aria-label="Restaurant navigation">
        <Link className="button-secondary" href={`/dashboard/${tenantId}/orders`}>Orders</Link>
        <Link className="button-secondary" href={`/dashboard/${tenantId}/setup`}>Setup</Link>
      </nav>
    </header>
    <section className="dashboard-content">
      <p className="eyebrow">GUEST RETENTION</p>
      <h1>Guest customers</h1>
      <p className="muted">Review guests who chose to share contact details. Anonymous QR ordering remains available.</p>
      <CustomersManager tenantId={tenantId} />
    </section>
  </main>;
}
