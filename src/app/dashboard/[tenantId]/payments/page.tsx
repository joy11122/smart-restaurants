import WorkspaceHeader from "@/components/workspace-header";
import { redirect, notFound } from "next/navigation";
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
    <WorkspaceHeader tenantId={tenantId} role={access.membership.role} />
    <section className="dashboard-content"><p className="eyebrow">PAYMENT SETTINGS</p><h1>Online payments</h1><p className="muted">Connect your restaurant&apos;s own SSLCommerz merchant account. Credentials are encrypted before storage.</p><PaymentGatewayManager tenantId={tenantId} /></section>
  </main>;
}
