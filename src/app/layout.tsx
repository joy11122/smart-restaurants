import type { Metadata, Viewport } from "next";
import { Inter } from "next/font/google";
import "./globals.css";

const inter = Inter({ subsets: ["latin"], variable: "--font-ui", display: "swap" });

export const metadata: Metadata = {
  title: { default: "Smart Restaurants", template: "%s | Smart Restaurants" },
  description: "QR ordering, kitchen operations, and table billing for restaurants in Bangladesh.",
  applicationName: "Smart Restaurants",
};
export const viewport: Viewport = { themeColor: "#8b5e3c", width: "device-width", initialScale: 1 };

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="en"><body className={`${inter.variable} ${inter.className}`}>
    <a className="skip-link" href="#main-content">Skip to main content</a>
    <div id="main-content" tabIndex={-1}>{children}</div>
  </body></html>;
}
