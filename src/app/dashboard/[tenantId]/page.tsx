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
import { Subscription } from "@/models/subscription";
import { PLAN_CATALOG } from "@/lib/plan-catalog";

const money = (value: number) => new Intl.NumberFormat("en-BD", { style: "currency", currency: "BDT", maximumFractionDigits: 0 }).format(value);
const dateKey = (date: Date) => new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Dhaka", year: "numeric", month: "2-digit", day: "2-digit" }).format(date);
const startOfDhakaDay = (date: Date) => new Date(dateKey(date) + "T00:00:00+06:00");
const startOfDhakaMonth = (date: Date) => new Date(dateKey(date).slice(0, 7) + "-01T00:00:00+06:00");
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
  const tomorrowStart = new Date(todayStart.getTime() + 24 * 60 * 60 * 1000);
  const monthStart = startOfDhakaMonth(now);
  const [tenant, branches, staffCount, tableCount, menuItemCount, todayOrderCount, todayPayments, monthPayments, recentOrders, topItems, subscription] = await Promise.all([
    Tenant.findById(tenantId).select("name slug").lean(),
    Branch.find({ _id: { $in: branchIds }, tenantId, isActive: true }).select("name").sort({ isDefault: -1, name: 1 }).lean(),
    Membership.countDocuments({ tenantId, status: "active", role: { $ne: "owner" } }),
    RestaurantTable.countDocuments(branchFilter),
    MenuItem.countDocuments(branchFilter),
    Order.countDocuments({ ...branchFilter, createdAt: { $gte: todayStart, $lt: tomorrowStart } }),
    Payment.aggregate([{ $match: { ...aggregateBranchFilter, receivedAt: { $gte: todayStart, $lt: tomorrowStart } } }, { $group: { _id: null, total: { $sum: "$amount" } } }]),
    Payment.aggregate([{ $match: { ...aggregateBranchFilter, receivedAt: { $gte: monthStart, $lt: tomorrowStart } } }, { $group: { _id: null, total: { $sum: "$amount" } } }]),
    Order.find({ ...branchFilter, status: { $ne: "cancelled" } }).sort({ createdAt: -1 }).limit(6).select("orderNumber status total createdAt tableId items").populate("tableId", "name").lean(),
    Order.aggregate([{ $match: { ...aggregateBranchFilter, status: { $ne: "cancelled" } } }, { $unwind: "$items" }, { $group: { _id: "$items.name", sold: { $sum: "$items.quantity" }, revenue: { $sum: "$items.lineTotal" } } }, { $sort: { sold: -1 } }, { $limit: 4 }]),
    Subscription.findOne({ tenantId }).lean(),
  ]);

  const tenantRecord = tenant as { name?: string; slug?: string } | null;
  const subscriptionRecord = subscription as { planCode?: string; status?: string; trialEndsAt?: Date; currentPeriodEndsAt?: Date } | null;
  const plan = PLAN_CATALOG[subscriptionRecord?.planCode as keyof typeof PLAN_CATALOG] ?? PLAN_CATALOG.trial;
  const planEnd = subscriptionRecord?.status === "trialing" ? subscriptionRecord.trialEndsAt : subscriptionRecord?.currentPeriodEndsAt;
  const daysLeft = planEnd ? Math.max(0, Math.ceil((new Date(planEnd).getTime() - now.getTime()) / 86400000)) : 0;
  const todayRevenue = Number(todayPayments[0]?.total ?? 0);
  const monthRevenue = Number(monthPayments[0]?.total ?? 0);
  const nav = [
    { href: `/dashboard/${tenantId}`, label: "Dashboard", icon: "▦", active: true },
    { href: `/dashboard/${tenantId}/orders`, label: "Orders", icon: "▤" },
    { href: `/dashboard/${tenantId}/menu`, label: "Menu Management", icon: "☷" },
    { href: `/dashboard/${tenantId}/pos`, label: "POS / New Bill", icon: "▣" },
    { href: `/dashboard/${tenantId}/kitchen`, label: "Kitchen Display", icon: "▤" },
    { href: `/dashboard/${tenantId}/customers`, label: "Customers", icon: "♙" },
    { href: `/dashboard/${tenantId}/setup`, label: "Restaurant Setup", icon: "⚙" },
    { href: `/dashboard/${tenantId}/billing`, label: "Plan & Usage", icon: "◇" },
    { href: `/dashboard/${tenantId}/payments`, label: "Payments", icon: "৳" },
  ];

  return (
    <main className="owner-dashboard">
      <aside className="owner-sidebar">
        <Link href="/dashboard" className="owner-brand"><span>♨</span><b>Owner Panel</b></Link>
        <div className="owner-restaurant-switch"><small>MANAGING</small><strong>{tenantRecord?.name ?? "Restaurant"}</strong><span>⌄</span></div>
        <nav aria-label="Restaurant navigation" className="owner-nav">
          {nav.filter((item) => item.href.endsWith("/dashboard") || item.active || item.label === "Dashboard" || (item.label !== "Payments" || access.membership.role === "owner")).map((item) => (
            <Link href={item.href} key={item.href} className={item.active ? "owner-nav-link active" : "owner-nav-link"}><span aria-hidden="true">{item.icon}</span>{item.label}</Link>
          ))}
        </nav>
        <div className="owner-sidebar-footer"><span className="owner-avatar">{(session.user.name ?? "O").slice(0, 1).toUpperCase()}</span><span><b>{session.user.name ?? "Restaurant Owner"}</b><small>{statusLabel(access.membership.role)}</small></span></div>
      </aside>

      <section className="owner-main">
        <header className="owner-topbar">
          <div className="owner-topbar-left"><span className="owner-mobile-brand">Owner Panel</span><span className="owner-breadcrumb">Restaurant workspace / Dashboard</span><details className="owner-mobile-menu"><summary aria-label="Open dashboard navigation">☰</summary><nav aria-label="Mobile restaurant navigation">{nav.filter((item) => item.label !== "Payments" || access.membership.role === "owner").map((item) => <Link href={item.href} key={item.href}>{item.label}</Link>)}</nav></details></div>
          <div className="owner-topbar-actions"><Link href="/" className="owner-visit-link">↗ <span>Visit Website</span></Link><span className="owner-user-name">{session.user.name ?? session.user.email}</span><span className="owner-avatar">{(session.user.name ?? "O").slice(0, 1).toUpperCase()}</span><form action={async () => { "use server"; await signOut({ redirectTo: "/" }); }}><button className="owner-signout" type="submit">Sign out</button></form></div>
        </header>
        <div className="owner-content">
          <div className="owner-page-heading"><div><p className="owner-eyebrow">OVERVIEW</p><h1>Dashboard</h1><p>Welcome back, {session.user.name ?? "Restaurant Owner"}!</p></div><span className="owner-date">{new Intl.DateTimeFormat("en-BD", { dateStyle: "full", timeZone: "Asia/Dhaka" }).format(now)}</span></div>

          <section className="owner-plan-card" aria-label="Current plan and restaurant usage">
            <div className="owner-plan-summary"><span className="owner-plan-icon">♛</span><div><small>CURRENT PLAN</small><strong>{plan.name}</strong><span>{planEnd ? `Expires ${new Intl.DateTimeFormat("en-GB", { dateStyle: "medium", timeZone: "Asia/Dhaka" }).format(new Date(planEnd))}` : "Plan period not configured"}</span></div><b>{daysLeft} days left</b></div>
            <div className="owner-plan-progress"><span style={{ width: `${Math.min(100, Math.max(0, (daysLeft / (subscriptionRecord?.status === "trialing" ? 14 : 30)) * 100))}%` }} /></div>
            <div className="owner-usage-grid">
              <div><span>♙</span><small>Staff</small><b>{staffCount} / {plan.limits.staff}</b></div>
              <div><span>▦</span><small>Tables</small><b>{tableCount} / {plan.limits.tables}</b></div>
              <div><span>☷</span><small>Menu items</small><b>{menuItemCount} / {plan.limits.menuItems}</b></div>
              <div><span>⌂</span><small>Branches</small><b>{branches.length} / {plan.limits.branches}</b></div>
            </div>
          </section>

          <section className="owner-metric-grid" aria-label="Restaurant performance">
            <article className="owner-metric"><span className="metric-icon green">৳</span><div><small>TODAY&apos;S REVENUE</small><strong>{money(todayRevenue)}</strong><span>Payments received today</span></div></article>
            <article className="owner-metric"><span className="metric-icon blue">▥</span><div><small>THIS MONTH</small><strong>{money(monthRevenue)}</strong><span>Payments received this month</span></div></article>
            <article className="owner-metric"><span className="metric-icon orange">▧</span><div><small>TOTAL ORDERS</small><strong>{todayOrderCount}</strong><span>Orders today</span></div></article>
            <article className="owner-metric"><span className="metric-icon purple">☷</span><div><small>MENU ITEMS</small><strong>{menuItemCount}</strong><span>Configured menu items</span></div></article>
          </section>

          <section className="owner-bottom-grid">
            <article className="owner-panel owner-orders-panel"><div className="owner-panel-heading"><div><h2>Recent Orders</h2><p>Latest restaurant orders</p></div><Link href={`/dashboard/${tenantId}/orders`}>View All ↗</Link></div>
              {recentOrders.length ? <div className="owner-order-list">{recentOrders.map((order) => {
                const table = order.tableId as unknown as { name?: string } | null;
                return <div className="owner-order-row" key={String(order._id)}><div><b>#{order.orderNumber}</b><small>{table?.name ?? "Table"} · {new Intl.DateTimeFormat("en-GB", { hour: "2-digit", minute: "2-digit", timeZone: "Asia/Dhaka" }).format(new Date(order.createdAt))}</small></div><strong>{money(order.total)}</strong><span className={`owner-order-status ${order.status}`}>{statusLabel(order.status)}</span><Link aria-label={`View order ${order.orderNumber}`} href={`/dashboard/${tenantId}/orders`}>↗</Link></div>;
              })}</div> : <div className="owner-empty-state">No orders yet. New QR and POS orders will appear here.</div>}
            </article>
            <article className="owner-panel owner-best-panel"><div className="owner-panel-heading"><div><h2>Top Selling Items</h2><p>Best sellers across your branches</p></div><Link href={`/dashboard/${tenantId}/menu`}>Menu ↗</Link></div>
              {topItems.length ? <div className="owner-best-list">{topItems.map((item) => <div className="owner-best-row" key={String(item._id)}><span className="owner-food-icon">✦</span><div><b>{typeof item._id === "string" ? item._id : item._id?.en ?? "Menu item"}</b><small>{item.sold} sold</small></div><strong>{money(item.revenue)}</strong></div>)}</div> : <div className="owner-empty-state">Sales insights will appear after your first completed orders.</div>}
            </article>
          </section>
        </div>
      </section>
    </main>
  );
}
