import { redirect } from "next/navigation";
import Link from "next/link";
import { auth, signOut } from "../../../auth";
import { connectToDatabase } from "@/lib/db";
import { Tenant } from "@/models/tenant";
import { TenantAdminControls } from "./tenant-admin-controls";
export default async function PlatformAdminPage() {
  const session = await auth(); if (!session?.user?.id || session.user.platformRole !== "admin") redirect("/dashboard");
  async function handleSignOut() { "use server"; await signOut({ redirectTo: "/" }); }
  await connectToDatabase();
  const tenants = await Tenant.find({}).sort({ createdAt: -1 }).limit(100).select("name slug status createdAt").lean();
  return <main className="dashboard-shell"><header className="dashboard-header"><strong>Smart Restaurants · Platform Admin</strong><nav className="header-actions"><Link className="button-secondary" href="/dashboard">Owner dashboard</Link><form action={handleSignOut}><button className="button-secondary" type="submit">Sign out</button></form></nav></header><section className="dashboard-content"><p className="eyebrow">PLATFORM CONTROL</p><h1>Restaurant workspaces</h1><p className="muted">Approve, suspend or reactivate tenant workspaces. Every action is recorded in the audit log.</p><div className="workspace-grid">{tenants.map((tenant) => <article className="workspace-card" key={String(tenant._id)}><h2>{tenant.name}</h2><p className="muted">/{tenant.slug}</p><span className="status-pill">{tenant.status.replace("_", " ")}</span><TenantAdminControls tenantId={String(tenant._id)} status={tenant.status} /></article>)}</div></section></main>;
}
