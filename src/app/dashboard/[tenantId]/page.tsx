import Link from "next/link";
import { redirect, notFound } from "next/navigation";
import { auth, signOut } from "../../../../auth";
import mongoose from "mongoose";
import { getAuthorizedTenantMembership } from "@/lib/tenant-access";
import { connectToDatabase } from "@/lib/db";
import { Tenant } from "@/models/tenant";
import { Branch } from "@/models/branch";
import { Membership } from "@/models/membership";
import { RestaurantTable } from "@/models/restaurant-table";
import { MenuItem } from "@/models/menu-item";
import { Order } from "@/models/order";
import { Payment } from "@/models/payment";
import { Customer } from "@/models/customer";
import { Subscription } from "@/models/subscription";
import { PLAN_CATALOG } from "@/lib/plan-catalog";

const money = (value: number) => new Intl.NumberFormat("en-BD", { style: "currency", currency: "BDT", maximumFractionDigits: 0 }).format(value);
const dateKey = (date: Date) => new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Dhaka", year: "numeric", month: "2-digit", day: "2-digit" }).format(date);
const startOfDhakaDay = (date: Date) => new Date(dateKey(date) + "T00:00:00+06:00");
const statusLabel = (value: string) => value.replaceAll("_", " ").replace(/^./, (letter) => letter.toUpperCase());

export default async function OwnerDashboardPage({ params }: { params: Promise<{ tenantId: string }> }) {
  const session = await auth();
  if (!session?.user?.id) redirect("/sign-in");
  const { tenantId } = await params;
  const access = await getAuthorizedTenantMembership(session.user.id, tenantId);
  if (!access) notFound();
  await connectToDatabase();

  const branchIds = access.membership.branchIds.map((id: { toString(): string }) => id.toString());
  const branchObjectIds = branchIds.map((id: string) => new mongoose.Types.ObjectId(id));
  const branchFilter = { tenantId, branchId: { $in: branchIds } };
  const aggregateBranchFilter = { tenantId: new mongoose.Types.ObjectId(tenantId), branchId: { $in: branchObjectIds } };
  const now = new Date();
  const todayStart = startOfDhakaDay(now);
  const tomorrowStart = new Date(todayStart.getTime() + 86400000);
  const weekStart = new Date(todayStart.getTime() - 6 * 86400000);

  const [tenant, branches, staffCount, tableCount, availableTables, pendingOrders, activeOrders, todayOrderCount, customerCount, todayPayments, weekPayments, recentOrders, topItems, subscription, orderTotals] = await Promise.all([
    Tenant.findById(tenantId).select("name slug").lean(),
    Branch.find({ _id: { $in: branchIds }, tenantId, isActive: true }).select("name").sort({ isDefault: -1, name: 1 }).lean(),
    Membership.countDocuments({ tenantId, status: "active", role: { $ne: "owner" } }),
    RestaurantTable.countDocuments(branchFilter),
    RestaurantTable.countDocuments({ ...branchFilter, status: "available" }),
    Order.countDocuments({ ...branchFilter, status: "pending", createdAt: { $gte: todayStart, $lt: tomorrowStart } }),
    Order.countDocuments({ ...branchFilter, status: { $in: ["accepted", "preparing"] }, createdAt: { $gte: todayStart, $lt: tomorrowStart } }),
    Order.countDocuments({ ...branchFilter, createdAt: { $gte: todayStart, $lt: tomorrowStart } }),
    Customer.countDocuments({ tenantId }),
    Payment.aggregate([{ $match: { ...aggregateBranchFilter, receivedAt: { $gte: todayStart, $lt: tomorrowStart } } }, { $group: { _id: null, total: { $sum: "$amount" } } }]),
    Payment.aggregate([{ $match: { ...aggregateBranchFilter, receivedAt: { $gte: weekStart, $lt: tomorrowStart } } }, { $group: { _id: { $dateToString: { format: "%Y-%m-%d", date: "$receivedAt", timezone: "Asia/Dhaka" } }, total: { $sum: "$amount" } } }]),
    Order.find({ ...branchFilter, status: { $ne: "cancelled" } }).sort({ createdAt: -1 }).limit(5).select("orderNumber status total createdAt tableId items").populate("tableId", "name").lean(),
    Order.aggregate([{ $match: { ...aggregateBranchFilter, status: { $ne: "cancelled" } } }, { $unwind: "$items" }, { $group: { _id: "$items.name", sold: { $sum: "$items.quantity" }, revenue: { $sum: "$items.lineTotal" } } }, { $sort: { sold: -1 } }, { $limit: 4 }]),
    Subscription.findOne({ tenantId }).lean(),
    Order.aggregate([{ $match: { ...aggregateBranchFilter, status: { $ne: "cancelled" } } }, { $group: { _id: null, count: { $sum: 1 }, revenue: { $sum: "$total" } } }]),
  ]);

  const tenantRecord = tenant as { name?: string; slug?: string } | null;
  const subscriptionRecord = subscription as { planCode?: string; status?: string; trialEndsAt?: Date; currentPeriodEndsAt?: Date } | null;
  const plan = PLAN_CATALOG[subscriptionRecord?.planCode as keyof typeof PLAN_CATALOG] ?? PLAN_CATALOG.trial;
  const planEnd = subscriptionRecord?.status === "trialing" ? subscriptionRecord.trialEndsAt : subscriptionRecord?.currentPeriodEndsAt;
  const daysLeft = planEnd ? Math.max(0, Math.ceil((new Date(planEnd).getTime() - now.getTime()) / 86400000)) : 0;
  const todayRevenue = Number(todayPayments[0]?.total ?? 0);
  const totalOrders = Number(orderTotals[0]?.count ?? 0);
  const averageOrder = totalOrders ? Number(orderTotals[0]?.revenue ?? 0) / totalOrders : 0;
  const paymentByDay = new Map<string, number>(weekPayments.map((item: { _id: string; total: number }) => [item._id, Number(item.total)]));
  const chartDays = Array.from({ length: 7 }, (_, index) => {
    const day = new Date(weekStart.getTime() + index * 86400000);
    return { key: dateKey(day), label: new Intl.DateTimeFormat("en", { weekday: "short", timeZone: "Asia/Dhaka" }).format(day), value: paymentByDay.get(dateKey(day)) ?? 0 };
  });
  const maxRevenue = Math.max(1, ...chartDays.map((day) => day.value));
  const nav = [
    { href: `/dashboard/${tenantId}`, label: "Dashboard", icon: "▦", active: true },
    { href: `/dashboard/${tenantId}/orders`, label: "Orders", icon: "▤" },
    { href: `/dashboard/${tenantId}/setup`, label: "Tables", icon: "▥" },
    { href: `/dashboard/${tenantId}/kitchen`, label: "Kitchen", icon: "♨" },
    { href: `/dashboard/${tenantId}/menu`, label: "Menus", icon: "☷" },
    { href: `/dashboard/${tenantId}/customers`, label: "Customers", icon: "♙" },
    { href: `/dashboard/${tenantId}/setup`, label: "Settings", icon: "⚙" },
  ];

  return (
    <main className="owner-dashboard owner-dashboard-v2">
      <aside className="owner-sidebar">
        <Link href="/dashboard" className="owner-brand"><span>●</span><b>Smart Restaurants</b></Link>
        <div className="owner-restaurant-switch"><small>RESTAURANT</small><strong>{tenantRecord?.name ?? "Restaurant"}</strong><span>⌄</span></div>
        <p className="owner-nav-caption">WORKSPACE</p>
        <nav aria-label="Restaurant navigation" className="owner-nav">
          {nav.map((item) => <Link href={item.href} key={item.label} className={item.active ? "owner-nav-link active" : "owner-nav-link"}><span aria-hidden="true">{item.icon}</span>{item.label}</Link>)}
        </nav>
        <p className="owner-nav-caption owner-nav-caption-lower">MANAGEMENT</p>
        <nav className="owner-nav">
          <Link href={`/dashboard/${tenantId}/payments`} className="owner-nav-link"><span>৳</span>Payments</Link>
          <Link href={`/dashboard/${tenantId}/billing`} className="owner-nav-link"><span>◇</span>Plan & Usage</Link>
        </nav>
        <div className="owner-sidebar-footer"><span className="owner-avatar">{(session.user.name ?? "O").slice(0, 1).toUpperCase()}</span><span><b>{session.user.name ?? "Restaurant Owner"}</b><small>{statusLabel(access.membership.role)}</small></span></div>
      </aside>

      <section className="owner-main">
        <header className="owner-topbar">
          <div className="owner-topbar-left"><span className="owner-mobile-brand">Smart Restaurants</span><span className="owner-breadcrumb">{tenantRecord?.name ?? "Restaurant"} / Overview</span><details className="owner-mobile-menu"><summary aria-label="Open dashboard navigation">☰</summary><nav aria-label="Mobile restaurant navigation">{nav.map((item) => <Link href={item.href} key={item.label}>{item.label}</Link>)}</nav></details></div>
          <div className="owner-topbar-actions"><span className="owner-branch-pill">● {branches[0]?.name ?? "Main Branch"}</span><Link href="/" className="owner-visit-link">↗ <span>View Store</span></Link><span className="owner-avatar">{(session.user.name ?? "O").slice(0, 1).toUpperCase()}</span><form action={async () => { "use server"; await signOut({ redirectTo: "/" }); }}><button className="owner-signout" type="submit">Sign out</button></form></div>
        </header>

        <div className="owner-content">
          <div className="owner-page-heading"><div><p className="owner-eyebrow">RESTAURANT OVERVIEW</p><h1>Dashboard</h1><p>Here&apos;s what&apos;s happening at your restaurant today.</p></div><span className="owner-date">{new Intl.DateTimeFormat("en-BD", { dateStyle: "full", timeZone: "Asia/Dhaka" }).format(now)}</span></div>

          <section className="owner-quick-stats" aria-label="Live restaurant status">
            <article className="owner-quick-card"><div className="owner-quick-icon coral">◷</div><div><small>Pending Orders</small><strong>{pendingOrders}</strong><span>Need your attention</span></div><Link href={`/dashboard/${tenantId}/orders`} aria-label="View pending orders">↗</Link></article>
            <article className="owner-quick-card"><div className="owner-quick-icon amber">♨</div><div><small>Orders in Progress</small><strong>{activeOrders}</strong><span>Accepted or preparing</span></div><Link href={`/dashboard/${tenantId}/kitchen`} aria-label="View kitchen orders">↗</Link></article>
            <article className="owner-quick-card"><div className="owner-quick-icon mint">▦</div><div><small>Available Tables</small><strong>{availableTables}<em> / {tableCount}</em></strong><span>Ready for new guests</span></div><Link href={`/dashboard/${tenantId}/setup`} aria-label="Manage tables">↗</Link></article>
          </section>

          <section className="owner-insights-grid" id="revenue-overview">
            <article className="owner-panel owner-revenue-panel"><div className="owner-panel-heading"><div><h2>Total Revenue</h2><p>Payment collection · Last 7 days</p></div><span className="owner-panel-tag">THIS WEEK</span></div><div className="owner-revenue-total">{money(todayRevenue)}<small> today</small></div><div className="owner-chart" role="img" aria-label={`Revenue over the last seven days: ${chartDays.map((day) => `${day.label} ${money(day.value)}`).join(", ")}`}>{chartDays.map((day) => <div className="owner-chart-column" key={day.key}><span className="owner-chart-value">{day.value ? money(day.value) : ""}</span><div className="owner-chart-track"><span style={{ height: `${Math.max(day.value ? 8 : 2, (day.value / maxRevenue) * 100)}%` }} /></div><small>{day.label}</small></div>)}</div></article>
            <article className="owner-panel owner-business-panel"><div className="owner-panel-heading"><div><h2>Business Data</h2><p>Restaurant at a glance</p></div><span className="owner-panel-tag">ALL TIME</span></div><div className="owner-business-list"><div className="business-data-lilac"><span>♙</span><div><small>Customers</small><strong>{customerCount.toLocaleString("en-BD")}</strong></div><Link href={`/dashboard/${tenantId}/customers`}>↗</Link></div><div className="business-data-peach"><span>▤</span><div><small>Total Orders</small><strong>{totalOrders.toLocaleString("en-BD")}</strong></div><Link href={`/dashboard/${tenantId}/orders`}>↗</Link></div><div className="business-data-mint"><span>৳</span><div><small>Average Order Value</small><strong>{money(averageOrder)}</strong></div><Link href={`/dashboard/${tenantId}/payments`}>↗</Link></div></div></article>
          </section>

          <section className="owner-bottom-grid owner-bottom-grid-v2">
            <article className="owner-panel owner-orders-panel"><div className="owner-panel-heading"><div><h2>Recent Activity</h2><p>Latest order updates across your restaurant</p></div><Link href={`/dashboard/${tenantId}/orders`}>View All ↗</Link></div>
              {recentOrders.length ? <div className="owner-order-list">{recentOrders.map((order) => { const table = order.tableId as unknown as { name?: string } | null; return <div className="owner-order-row owner-activity-row" key={String(order._id)}><span className="owner-activity-icon">▣</span><div><b>Order #{order.orderNumber}</b><small>{table?.name ?? "Table"} · {new Intl.DateTimeFormat("en-GB", { hour: "2-digit", minute: "2-digit", timeZone: "Asia/Dhaka" }).format(new Date(order.createdAt))}</small></div><strong>{money(order.total)}</strong><span className={`owner-order-status ${order.status}`}>{statusLabel(order.status)}</span></div>; })}</div> : <div className="owner-empty-state">No orders yet. New QR and POS orders will appear here.</div>}
            </article>
            <article className="owner-panel owner-best-panel"><div className="owner-panel-heading"><div><h2>Top Dishes</h2><p>Most ordered menu items</p></div><Link href={`/dashboard/${tenantId}/menu`}>View Menu ↗</Link></div>
              {topItems.length ? <div className="owner-best-list">{topItems.map((item) => <div className="owner-best-row" key={String(item._id)}><span className="owner-food-icon">✦</span><div><b>{typeof item._id === "string" ? item._id : item._id?.en ?? "Menu item"}</b><small>{item.sold} orders sold</small></div><strong>{item.sold}</strong></div>)}</div> : <div className="owner-empty-state">Top dishes will appear after your first orders.</div>}
            </article>
          </section>
          <section className="owner-plan-strip"><div><b>{plan.name} plan</b><span>{daysLeft} days remaining · {staffCount} staff · {branches.length} branches</span></div><Link href={`/dashboard/${tenantId}/billing`}>Manage plan ↗</Link></section>
        </div>
      </section>
    </main>
  );
}
