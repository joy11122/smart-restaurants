import Link from "next/link";
import type { ReactNode } from "react";

type ResponsiveNavbarProps = {
  brandHref: string;
  children: ReactNode;
  label?: string;
};

export default function ResponsiveNavbar({
  brandHref,
  children,
  label = "Smart Restaurants",
}: ResponsiveNavbarProps) {
  return (
    <header className="professional-navbar">
      <div className="professional-navbar-inner">
        <Link href={brandHref} className="professional-navbar-brand" aria-label="Smart Restaurants home">
          <span className="professional-navbar-mark" aria-hidden="true">SR</span>
          <span className="professional-navbar-name">{label}<small>Restaurant operations, connected</small></span>
        </Link>
        <nav className="professional-navbar-desktop" aria-label="Primary navigation">
          {children}
        </nav>
        <details className="professional-navbar-mobile">
          <summary aria-label="Open navigation menu">
            <span className="navbar-menu-icon" aria-hidden="true"><i /><i /><i /></span>
            <span className="sr-only">Menu</span>
          </summary>
          <nav className="professional-navbar-panel" aria-label="Mobile navigation">
            {children}
          </nav>
        </details>
      </div>
    </header>
  );
}
