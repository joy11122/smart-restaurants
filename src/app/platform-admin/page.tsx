import Link from "next/link";
import { redirect } from "next/navigation";
import { auth, signOut } from "../../../auth";
import { connectToDatabase } from "@/lib/db";
import { Tenant } from "@/models/tenant";
import { TenantAdminControls } from "./tenant-admin-controls";

const statusLabel = (value: string) => value.replaceAll("_", " ").replace(/^./, (letter) => letter.toUpperCase());

export default async function PlatformAdminPage() {
  const session = await auth();
  if (!session?.user?.id || session.user.platformRole !== "admin") redirect("/dashboard");

  async function handleSignOut() {
    "use server";
    await signOut({ redirectTo: "/" });
  }

  await connectToDatabase();
  const [tenants, totalCount, pendingCount, activeCount, suspendedCount] = await Promise.all([
    Tenant.find({}).sort({ createdAt: -1 }).limit(100).select("name slug status createdAt").lean(),
    Tenant.countDocuments({}),
    Tenant.countDocuments({ status: { $in: ["pending_review", "trialing"] } }),
    Tenant.countDocuments({ status: { $in: ["active", "approved"] } }),
    Tenant.countDocuments({ status: "suspended" }),
  ]);

  const nav = [
    { href: "#overview", label: "Overview", icon: "▦" },
    { href: "#restaurants", label: "Restaurants", icon: "▤" },
  ];

  return (
    <main className="owner-dashboard owner-dashboard-v2 platform-admin-dashboard">
      <aside className="owner-sidebar">
        <Link href="/dashboard" className="owner-brand" aria-label="SR home"><span className="owner-brand-mark">SR</span><b>SR</b></Link>
        <div className="owner-restaurant-switch"><small>ADMIN WORKSPACE</small><strong>Platform control</strong><span>⌄</span></div>
        <p className="owner-nav-caption">PLATFORM</p>
        <nav aria-label="Platform administration" className="owner-nav">
          {nav.map((item, index) => <Link href={item.href} key={item.label} className={index === 0 ? "owner-nav-link active" : "owner-nav-link"}><span aria-hidden="true">{item.icon}</span>{item.label}</Link>)}
        </nav>
        <p className="owner-nav-caption owner-nav-caption-lower">WORKSPACE</p>
        <nav className="owner-nav">
          <Link href="/dashboard" className="owner-nav-link"><span>⌂</span>Owner dashboard</Link>
        </nav>
        <div className="owner-sidebar-footer"><span className="owner-avatar">{(session.user.name ?? "A").slice(0, 1).toUpperCase()}</span><span><b>{session.user.name ?? "Platform Admin"}</b><small>Platform administrator</small></span></div>
      </aside>

      <section className="owner-main">
        <header className="owner-topbar">
          <div className="owner-topbar-left">
            <Link href="/dashboard" className="owner-mobile-brand" aria-label="SR home">SR</Link>
            <span className="owner-breadcrumb">Platform / Overview</span>

          </div>
          <div className="owner-topbar-actions">
            <details className="owner-mobile-menu">
              <summary aria-label="Open platform navigation"><span></span><span></span><span></span></summary>
              <nav aria-label="Mobile platform navigation">
                <strong className="owner-mobile-menu-user">{session.user.name ?? "Platform Admin"}</strong>
                <Link href="#overview">Overview</Link>
                <Link href="#restaurants">Restaurants</Link>
                <Link href="/dashboard">Owner dashboard</Link>
                <form action={handleSignOut}><button className="owner-mobile-signout" type="submit">Sign out</button></form>
              </nav>
            </details>
            <span className="owner-branch-pill">● Platform status: Online</span>
            <Link href="/dashboard" className="owner-visit-link">↗ <span>Owner dashboard</span></Link>
            <span className="owner-avatar">{(session.user.name ?? "A").slice(0, 1).toUpperCase()}</span>
            <form action={handleSignOut}><button className="owner-signout" type="submit">Sign out</button></form>
          </div>
        </header>

        <div className="owner-content" id="overview">
          <div className="owner-page-heading">
            <div><p className="owner-eyebrow">PLATFORM CONTROL CENTER</p><h1>Platform dashboard</h1><p>Monitor restaurant workspaces and manage platform access.</p></div>
            <span className="owner-date">{new Intl.DateTimeFormat("en-BD", { dateStyle: "full", timeZone: "Asia/Dhaka" }).format(new Date())}</span>
          </div>

          <section className="owner-quick-stats platform-admin-stats" aria-label="Platform overview">
            <article className="owner-quick-card"><div className="owner-quick-icon coral">▦</div><div><small>Total restaurants</small><strong>{totalCount.toLocaleString("en-BD")}</strong><span>All registered workspaces</span></div><a href="#restaurants" aria-label="View restaurants">↗</a></article>
            <article className="owner-quick-card"><div className="owner-quick-icon amber">◷</div><div><small>Awaiting review</small><strong>{pendingCount.toLocaleString("en-BD")}</strong><span>Need admin attention</span></div><a href="#restaurants" aria-label="Review restaurants">↗</a></article>
            <article className="owner-quick-card"><div className="owner-quick-icon mint">✓</div><div><small>Active workspaces</small><strong>{activeCount.toLocaleString("en-BD")}</strong><span>{suspendedCount.toLocaleString("en-BD")} suspended</span></div><a href="#restaurants" aria-label="Manage active workspaces">↗</a></article>
          </section>

          <section className="owner-panel platform-admin-list-panel" id="restaurants">
            <div className="owner-panel-heading platform-admin-list-heading">
              <div><h2>Restaurant workspaces</h2><p>Approve, suspend or reactivate tenant access. Every action is recorded in the audit log.</p></div>
              <span className="owner-panel-tag">LATEST 100</span>
            </div>
            {tenants.length ? <div className="platform-admin-tenant-list">
              {tenants.map((tenant) => (
                <article className="platform-admin-tenant-row" key={String(tenant._id)}>
                  <div className="platform-admin-tenant-identity">
                    <span className="platform-admin-tenant-icon">▤</span>
                    <div><b>{tenant.name}</b><small>/{tenant.slug}</small></div>
                  </div>
                  <div className="platform-admin-tenant-meta">
                    <span className={`platform-admin-status status-${tenant.status}`}>{statusLabel(tenant.status)}</span>
                    <small>Created {new Intl.DateTimeFormat("en-BD", { dateStyle: "medium", timeZone: "Asia/Dhaka" }).format(new Date(tenant.createdAt))}</small>
                  </div>
                  <TenantAdminControls tenantId={String(tenant._id)} status={tenant.status} />
                </article>
              ))}
            </div> : <div className="owner-empty-state">No restaurant workspaces have been registered yet.</div>}
          </section>
          <p className="platform-admin-footnote">Showing up to 100 most recently created restaurant workspaces.</p>
        </div>
      </section>
    </main>
  );
}
