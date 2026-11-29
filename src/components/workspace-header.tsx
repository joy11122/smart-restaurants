import Link from "next/link";
import { signOut } from "../../auth";
type WorkspaceHeaderProps = { tenantId: string; role: string };
export default function WorkspaceHeader({ tenantId, role }: WorkspaceHeaderProps) {
  async function handleSignOut() { "use server"; await signOut({ redirectTo: "/" }); }
  const links = [
    { href: `/dashboard/${tenantId}/setup`, label: "Setup", visible: true },
    { href: `/dashboard/${tenantId}/menu`, label: "Menu", visible: true },
    { href: `/dashboard/${tenantId}/orders`, label: "Orders", visible: true },
    { href: `/dashboard/${tenantId}/kitchen`, label: "Kitchen", visible: ["owner", "manager", "kitchen"].includes(role) },
    { href: `/dashboard/${tenantId}/pos`, label: "POS", visible: ["owner", "manager", "cashier"].includes(role) },
    { href: `/dashboard/${tenantId}/customers`, label: "Guests", visible: ["owner", "manager"].includes(role) },
    { href: `/dashboard/${tenantId}/billing`, label: "Plan & usage", visible: ["owner", "manager"].includes(role) },
    { href: `/dashboard/${tenantId}/payments`, label: "Payments", visible: role === "owner" },
  ];
  return <header className="dashboard-header !h-auto min-h-[72px] flex-wrap gap-3 py-3">
    <Link className="brand shrink-0" href="/dashboard">Smart Restaurants</Link>
    <nav className="header-actions max-w-full flex-wrap gap-2" aria-label="Workspace navigation">
      <Link className="button-secondary" href="/dashboard">All workspaces</Link>
      {links.filter((link) => link.visible).map((link) => <Link className="button-secondary" href={link.href} key={link.href}>{link.label}</Link>)}
      <form action={handleSignOut}><button className="button-secondary" type="submit">Sign out</button></form>
    </nav>
  </header>;
}
