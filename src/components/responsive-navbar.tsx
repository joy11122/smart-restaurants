import Link from "next/link";
import type { ReactNode } from "react";

type ResponsiveNavbarProps = {
  brandHref: string;
  children: ReactNode;
  label?: string;
  userName?: string | null;
  userEmail?: string | null;
  accountMenu?: ReactNode;
};

export default function ResponsiveNavbar({
  brandHref,
  children,
  label = "Smart Restaurants",
  userName,
  userEmail,
  accountMenu,
}: ResponsiveNavbarProps) {
  const displayName = userName || userEmail || "Account";
  const account = userName || userEmail ? (
    <details className="navbar-account-menu">
      <summary aria-label="Open account menu">
        <span className="navbar-account-avatar" aria-hidden="true">
          {displayName.trim().slice(0, 1).toUpperCase()}
        </span>
        <span className="navbar-account-identity">
          <strong>{displayName}</strong>
          {userEmail ? <small>{userEmail}</small> : null}
        </span>
        <span className="navbar-account-chevron" aria-hidden="true">⌄</span>
      </summary>
      <div className="navbar-account-panel">{accountMenu}</div>
    </details>
  ) : null;

  return (
    <header className="professional-navbar">
      <div className="professional-navbar-inner">
        <Link href={brandHref} className="professional-navbar-brand" aria-label="Smart Restaurants home">
          <span className="professional-navbar-mark" aria-hidden="true">SR</span>
          <span className="professional-navbar-name">{label}<small>Restaurant operations, connected</small></span>
        </Link>
        <nav className="professional-navbar-desktop" aria-label="Main navigation">
          {children}
          {account}
        </nav>
        <details className="professional-navbar-mobile">
          <summary aria-label="Open navigation menu">
            <span className="navbar-menu-icon" aria-hidden="true"><i /><i /><i /></span>
            <span className="sr-only">Menu</span>
          </summary>
          <nav className="professional-navbar-panel" aria-label="Mobile navigation">
            {children}
            {account}
          </nav>
        </details>
      </div>
    </header>
  );
}
