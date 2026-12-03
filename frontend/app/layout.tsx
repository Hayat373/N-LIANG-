import type { Metadata, Viewport } from "next";
import { Menbere, Noto_Sans_Ethiopic } from "next/font/google";
import "./globals.css";

const ethiopic = Noto_Sans_Ethiopic({
  variable: "--font-ethiopic",
  subsets: ["ethiopic", "latin"],
});

// Display face: a rounded Ethiopic sans with Latin, so NÜLIANG and Amharic headings match.
const menbere = Menbere({
  variable: "--font-menbere",
  subsets: ["ethiopic", "latin"],
});

// Disguise: the tab, home-screen icon and app switcher all say "Calculator".
export const metadata: Metadata = {
  title: "Calculator",
  description: "Calculator",
  robots: { index: false, follow: false },
};

export const viewport: Viewport = {
  themeColor: "#111827",
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="am" className={`${ethiopic.variable} ${menbere.variable} h-full antialiased`}>
      <body className="min-h-full bg-[#ece6f6]">{children}</body>
    </html>
  );
}
