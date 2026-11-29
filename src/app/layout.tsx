import type { Metadata, Viewport } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: { default: "Smart Restaurants", template: "%s | Smart Restaurants" },
  description: "QR ordering, kitchen operations, and table billing for restaurants in Bangladesh.",
  applicationName: "Smart Restaurants",
};
export const viewport: Viewport = { themeColor: "#101828", width: "device-width", initialScale: 1 };

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="en"><body>
    <a className="skip-link" href="#main-content">Skip to main content</a>
    <div id="main-content" tabIndex={-1}>{children}</div>
  </body></html>;
}
