import type { Metadata } from "next";

// shop/page.tsx is a Client Component, so its metadata lives in this layout instead
export const metadata: Metadata = {
  title: "Shop All Jewelry",
  description:
    "Browse anti-tarnish, water-resistant and skin-friendly jewelry: bangles, bracelets, necklaces, earrings and rings from Treasure Trove by Gurasim.",
  alternates: { canonical: "/shop" },
};

export default function ShopLayout({ children }: { children: React.ReactNode }) {
  return children;
}
