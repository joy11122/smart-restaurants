import Link from "next/link";
import { signOut } from "../../auth";
import ResponsiveNavbar from "@/components/responsive-navbar";

type WorkspaceHeaderProps = { tenantId: string; role: string };

export default function WorkspaceHeader({ tenantId, role }: WorkspaceHeaderProps) {
  async function handleSignOut() {
    "use server";
    await signOut({ redirectTo: "/" });
  }

  const links = [
    { href: "/dashboard", label: "All workspaces", visible: true },
    { href: `/dashboard/${tenantId}/setup`, label: "Setup", visible: true },
    { href: `/dashboard/${tenantId}/menu`, label: "Menu", visible: true },
    { href: `/dashboard/${tenantId}/orders`, label: "Orders", visible: true },
    { href: `/dashboard/${tenantId}/kitchen`, label: "Kitchen", visible: ["owner", "manager", "kitchen"].includes(role) },
    { href: `/dashboard/${tenantId}/pos`, label: "POS", visible: ["owner", "manager", "cashier"].includes(role) },
    { href: `/dashboard/${tenantId}/customers`, label: "Guests", visible: ["owner", "manager"].includes(role) },
    { href: `/dashboard/${tenantId}/billing`, label: "Plan & usage", visible: ["owner", "manager"].includes(role) },
    { href: `/dashboard/${tenantId}/payments`, label: "Payments", visible: role === "owner" },
  ];

  return (
    <ResponsiveNavbar brandHref="/dashboard">
      {links.filter((link) => link.visible).map((link) => (
        <Link className="button-secondary" href={link.href} key={link.href}>{link.label}</Link>
      ))}
      <form action={handleSignOut}>
        <button className="button-secondary navbar-signout" type="submit">Sign out</button>
      </form>
    </ResponsiveNavbar>
  );
}
