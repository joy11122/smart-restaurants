import { redirect, notFound } from "next/navigation";
import Link from "next/link";
import { auth } from "../../../../../auth";
import { getAuthorizedTenantMembership } from "@/lib/tenant-access";
import PaymentGatewayManager from "./payment-gateway-manager";

export default async function PaymentSettingsPage({ params }: { params: Promise<{ tenantId: string }> }) {
  const session = await auth();
  if (!session?.user?.id) redirect("/sign-in");
  const { tenantId } = await params;
  const access = await getAuthorizedTenantMembership(session.user.id, tenantId);
  if (!access || access.membership.role !== "owner") notFound();
  return <main className="dashboard-shell">
    <header className="dashboard-header"><Link className="brand" href="/dashboard">Smart Restaurants</Link><nav className="header-actions" aria-label="Restaurant navigation"><Link className="button-secondary" href={`/dashboard/${tenantId}/pos`}>Point of sale</Link></nav></header>
    <section className="dashboard-content"><p className="eyebrow">PAYMENT SETTINGS</p><h1>Online payments</h1><p className="muted">Connect your restaurant&apos;s own SSLCommerz merchant account. Credentials are encrypted before storage.</p><PaymentGatewayManager tenantId={tenantId} /></section>
  </main>;
}
