import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Treasure Trove by Gurasim",
    short_name: "Treasure Trove",
    description: "Premium anti-tarnish, water-resistant and skin-friendly jewelry designed for everyday elegance.",
    start_url: "/",
    display: "standalone",
    background_color: "#EDE0D4",
    theme_color: "#EDE0D4",
    icons: [
      { src: "/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/icon-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
