import Link from "next/link";
import { redirect } from "next/navigation";
import { auth } from "../../../../../../auth";
import { connectToDatabase } from "@/lib/db";
import { getAuthorizedTenantMembership } from "@/lib/tenant-access";
import { getTenantUsage } from "@/lib/subscription-access";
import { PLAN_CATALOG } from "@/lib/plan-catalog";
import { Order } from "@/models/order";

function UsageRow({ label, used, limit }: { label: string; used: number; limit: number }) {
  const percent = Math.min(100, Math.round((used / limit) * 100));
  return <div className="billing-usage-row">
    <div><strong>{label}</strong><span>{used.toLocaleString()} / {limit.toLocaleString()}</span></div>
    <div className="billing-progress" role="progressbar" aria-label={label} aria-valuenow={used} aria-valuemin={0} aria-valuemax={limit}><span style={{ width: `${percent}%` }} /></div>
  </div>;
}

export default async function BillingPage({ params }: { params: Promise<{ tenantId: string }> }) {
  const session = await auth();
  if (!session?.user?.id) redirect("/sign-in");
  const { tenantId } = await params;
  const access = await getAuthorizedTenantMembership(session.user.id, tenantId);
  if (!access) redirect("/dashboard");
  if (!["owner", "manager"].includes(access.membership.role)) redirect(`/dashboard/${tenantId}/setup`);

  await connectToDatabase();
  const [usage, analytics] = await Promise.all([
    getTenantUsage(tenantId),
    Order.aggregate([
      { $match: { tenantId: access.tenant._id, createdAt: { $gte: new Date(Date.now() - 30 * 24 * 60 * 60 * 1000) }, status: { $ne: "cancelled" } } },
      { $group: { _id: null, orderCount: { $sum: 1 }, orderValue: { $sum: "$total" } } },
    ]),
  ]);
  const plan = PLAN_CATALOG[access.subscription.planCode];
  const metrics = analytics[0] ?? { orderCount: 0, orderValue: 0 };

  return <main className="dashboard-shell">
    <header className="dashboard-header"><Link className="brand" href={`/dashboard/${tenantId}/setup`}>Smart Restaurants</Link><Link href="/dashboard" className="workspace-action">All workspaces</Link></header>
    <section className="dashboard-content">
      <p className="eyebrow">SAAS PLAN & USAGE</p>
      <h1>Plan and usage</h1>
      <p className="muted">Review your current plan, resource limits, and recent restaurant activity.</p>
      <div className="billing-grid">
        <article className="setup-panel">
          <p className="eyebrow">CURRENT PLAN</p>
          <h2>{plan.name}</h2>
          <p className="muted">{plan.description}</p>
          <p><span className="status-pill">{access.subscription.status}</span></p>
          {access.subscription.status === "trialing" && <p className="muted">Trial ends {access.subscription.trialEndsAt.toLocaleDateString("en-BD", { dateStyle: "medium", timeZone: "Asia/Dhaka" })} (Bangladesh time).</p>}
          <p className="muted">Plan changes are handled by the platform team while subscription billing is being integrated. No payment has been collected from this page.</p>
        </article>
        <article className="setup-panel">
          <p className="eyebrow">LAST 30 DAYS</p>
          <div className="billing-metrics">
            <div><strong>{metrics.orderCount.toLocaleString()}</strong><span>Non-cancelled orders</span></div>
            <div><strong>৳{Math.round(metrics.orderValue).toLocaleString("en-BD")}</strong><span>Order value (not settled revenue)</span></div>
          </div>
        </article>
      </div>
      <article className="setup-panel billing-usage">
        <div className="setup-panel-heading"><div><h2>Resource usage</h2><p className="muted">Limits are enforced by the server when resources are created.</p></div></div>
        <UsageRow label="Branches" used={usage.branches} limit={access.subscription.limits.branches} />
        <UsageRow label="Tables" used={usage.tables} limit={access.subscription.limits.tables} />
        <UsageRow label="Menu items" used={usage.menuItems} limit={access.subscription.limits.menuItems} />
        <UsageRow label="Staff + pending invitations" used={usage.staff} limit={access.subscription.limits.staff} />
      </article>
      <article className="setup-panel">
        <h2>Available plans</h2>
        <div className="billing-plan-grid">{Object.entries(PLAN_CATALOG).map(([code, item]) => <div className="billing-plan" key={code}><h3>{item.name}</h3><p>{item.description}</p><ul><li>{item.limits.branches} branches</li><li>{item.limits.tables} tables</li><li>{item.limits.menuItems.toLocaleString()} menu items</li><li>{item.limits.staff} staff</li></ul><strong>{item.monthlyPriceBdt === 0 ? "Free trial" : "Contact for pricing"}</strong></div>)}</div>
      </article>
    </section>
  </main>;
}
