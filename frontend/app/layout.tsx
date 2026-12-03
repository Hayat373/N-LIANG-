import type { Metadata, Viewport } from "next";
import { Noto_Sans_Ethiopic, Noto_Serif_Ethiopic } from "next/font/google";
import "./globals.css";

const ethiopic = Noto_Sans_Ethiopic({
  variable: "--font-ethiopic",
  subsets: ["ethiopic", "latin"],
});

const ethiopicSerif = Noto_Serif_Ethiopic({
  variable: "--font-ethiopic-serif",
  subsets: ["ethiopic", "latin"],
  weight: ["500", "600", "700"],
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
    <html lang="am" className={`${ethiopic.variable} ${ethiopicSerif.variable} h-full antialiased`}>
      <body className="min-h-full bg-paper-2">{children}</body>
    </html>
  );
}
