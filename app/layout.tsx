import type { Metadata, Viewport } from "next";
import "./globals.css";
export const metadata: Metadata = {
  metadataBase: new URL("https://twincheck-eight.vercel.app"),
  title: "TwinCheck | Same name. Different basket.",
  description: "Anyone can make a Montra Composite with any name. TwinCheck shows every basket sharing a name, who made it, what is inside, and which one Montra itself made.",
  applicationName: "TwinCheck",
  icons: { icon: "/icon.svg" },
  openGraph: { title: "TwinCheck", description: "Same name. Different basket. Check before you buy a Montra Composite.", type: "website", url: "https://twincheck-eight.vercel.app" },
  twitter: { card: "summary_large_image", title: "TwinCheck", description: "Same name. Different basket. Check before you buy." }
};
export const viewport: Viewport = { width: "device-width", initialScale: 1, themeColor: "#f6f1e7" };
export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (<html lang="en"><body>{children}</body></html>);
}
