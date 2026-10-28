import type { Metadata, Viewport } from "next";
import { Cormorant_Garamond, Great_Vibes, Inter } from "next/font/google";
import "../globals.css";

const cormorant = Cormorant_Garamond({ subsets: ["latin"], weight: ["300", "400", "500", "600", "700"], variable: "--font-cormorant" });
const greatVibes = Great_Vibes({ subsets: ["latin"], weight: "400", variable: "--font-great-vibes" });
const inter = Inter({ subsets: ["latin"], variable: "--font-inter" });

export const metadata: Metadata = {
  title: "Back soon | Treasure Trove by Gurasim",
  robots: { index: false, follow: false },
};

export const viewport: Viewport = { themeColor: "#EDE0D4" };

// A page of its own (no navbar, cart or footer) shown to customers while the store is closed for maintenance
export default function MaintenanceLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body className={`${cormorant.variable} ${greatVibes.variable} ${inter.variable} font-sans bg-base-light text-text-light antialiased min-h-screen`}>
        {children}
      </body>
    </html>
  );
}
