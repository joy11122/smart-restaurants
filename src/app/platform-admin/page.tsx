import { redirect } from "next/navigation";
import { auth } from "../../../auth";
import { connectToDatabase } from "@/lib/db";
import { Tenant } from "@/models/tenant";
export default async function PlatformAdminPage() {
  const session = await auth(); if (!session?.user?.id || session.user.platformRole !== "admin") redirect("/dashboard");
  await connectToDatabase();
  const tenants = await Tenant.find({}).sort({ createdAt: -1 }).limit(100).select("name slug status createdAt").lean();
  return <main className="dashboard-shell"><header className="dashboard-header"><strong>Smart Restaurants · Platform Admin</strong></header><section className="dashboard-content"><p className="eyebrow">PLATFORM CONTROL</p><h1>Restaurant workspaces</h1><p className="muted">Tenant overview. Approval, suspension and reactivation actions will be connected with audit logging in a later hardening step.</p><div className="workspace-grid">{tenants.map((tenant) => <article className="workspace-card" key={tenant._id.toString()}><h2>{tenant.name}</h2><p className="muted">/{tenant.slug}</p><span className="status-pill">{tenant.status.replace("_", " ")}</span></article>)}</div></section></main>;
}
