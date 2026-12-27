import type { Metadata, Viewport } from "next";
import "./globals.css";
export const metadata: Metadata = {
  metadataBase: new URL("https://twincheck-eight.vercel.app"),
  title: "TwinCheck | Same name. Different basket.",
  description: "Anyone can make a Montra Composite with any name. TwinCheck shows every basket sharing a name, who made it, what is inside, and which one Montra itself made.",
  applicationName: "TwinCheck",
  icons: { icon: "/icon.svg", apple: "/apple-icon.svg" },
  openGraph: { title: "TwinCheck", description: "Same name. Different basket. Check before you buy a Montra Composite.", type: "website", url: "https://twincheck-eight.vercel.app", images: [{ url: "/logo.svg", width: 512, height: 512, alt: "TwinCheck logo" }] },
  twitter: { card: "summary", title: "TwinCheck", description: "Same name. Different basket. Check before you buy.", images: ["/logo.svg"] }
};
export const viewport: Viewport = { width: "device-width", initialScale: 1, themeColor: "#0057ff" };
export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (<html lang="en"><body>{children}</body></html>);
}
