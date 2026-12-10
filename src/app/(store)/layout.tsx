import type { Metadata, Viewport } from "next";
import { Cormorant_Garamond, Great_Vibes, Inter } from "next/font/google";
import { Providers } from "@/components/Providers";
import { PromoBanner } from "@/components/layout/PromoBanner";
import { Navbar } from "@/components/layout/Navbar";
import { Footer } from "@/components/layout/Footer";
import { CartDrawer } from "@/components/layout/CartDrawer";
import "../globals.css";
import { BRAND } from "@/config/brand";
import { getSiteUrl } from "@/lib/site-url";
import { getBannerMessages, getNavCategories } from "@/lib/layout-data";

// Pages without their own setting are rebuilt at most every 5 minutes (so the menu and announcement bar they carry stay fresh)
export const revalidate = 300;

const cormorant = Cormorant_Garamond({
  subsets: ["latin"],
  weight: ["300", "400", "500", "600", "700"],
  variable: "--font-cormorant",
});

// Calligraphy font used for the "Gurasim" part of the brand name
const greatVibes = Great_Vibes({
  subsets: ["latin"],
  weight: "400",
  variable: "--font-great-vibes",
});

const inter = Inter({
  subsets: ["latin"],
  variable: "--font-inter",
});

const SITE_NAME = "Treasure Trove by Gurasim";

// Logo and favicon come from the files in src/app (favicon.ico, icon.png, apple-icon.png, manifest.ts).
// Share images (opengraph-image.jpg, twitter-image.jpg) live in this (store) folder: the openGraph/twitter
// objects below would otherwise replace the images inherited from src/app, leaving pages with no og:image.
export const metadata: Metadata = {
  metadataBase: new URL(getSiteUrl()),
  title: {
    default: `${SITE_NAME} | ${BRAND.tagline}`,
    template: `%s | ${SITE_NAME}`,
  },
  description: BRAND.positioning,
  applicationName: SITE_NAME,
  keywords: [
    "Treasure Trove by Gurasim",
    "anti-tarnish jewelry",
    "gold plated jewelry",
    "stainless steel jewelry",
    "bangle bracelets",
    "waterproof jewelry India",
  ],
  openGraph: {
    type: "website",
    siteName: SITE_NAME,
    title: `${SITE_NAME} | ${BRAND.tagline}`,
    description: BRAND.positioning,
    locale: "en_IN",
  },
  twitter: {
    card: "summary_large_image",
    title: `${SITE_NAME} | ${BRAND.tagline}`,
    description: BRAND.positioning,
  },
};

export const viewport: Viewport = {
  themeColor: "#EDE0D4",
};

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const [navCategories, bannerMessages] = await Promise.all([getNavCategories(), getBannerMessages()]);
  return (
    <html lang="en">
      <body
        className={`${cormorant.variable} ${greatVibes.variable} ${inter.variable} font-sans bg-base-light text-text-light antialiased flex flex-col min-h-screen`}
      >
        <Providers>
          <PromoBanner initialMessages={bannerMessages} />
          <Navbar categories={navCategories} />
          <main className="flex-1 flex flex-col">
            {children}
          </main>
          <Footer />
          <CartDrawer />
        </Providers>
      </body>
    </html>
  );
}
