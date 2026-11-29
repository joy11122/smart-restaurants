import type { Metadata } from "next";
import QrMenu from "./qr-menu";

export const metadata: Metadata = { title: "Restaurant Menu", robots: { index: false, follow: false } };

export default async function QrMenuPage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  return <QrMenu token={token} />;
}
