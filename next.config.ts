import type { NextConfig } from "next";

// The store's own media bucket (set MEDIA_PUBLIC_URL), shown from this address
const mediaHost = (() => {
  try {
    return process.env.MEDIA_PUBLIC_URL ? new URL(process.env.MEDIA_PUBLIC_URL).hostname : null;
  } catch {
    return null;
  }
})();

const nextConfig: NextConfig = {
  async headers() {
    if (process.env.NODE_ENV === 'development') {
      return [];
    }
    return [
      {
        source: '/(.*)',
        headers: [
          {
            key: 'X-Content-Type-Options',
            value: 'nosniff',
          },
          {
            key: 'X-Frame-Options',
            value: 'DENY',
          },
          {
            key: 'Strict-Transport-Security',
            value: 'max-age=31536000; includeSubDomains',
          },
          {
            key: 'Referrer-Policy',
            value: 'strict-origin-when-cross-origin',
          },
        ],
      },
    ];
  },
  images: {
    // Pictures are resized by Cloudinary itself (see src/lib/image-loader.ts), not by the hosting platform
    loader: 'custom',
    loaderFile: './src/lib/image-loader.ts',
    // A short list of sizes: every size is a separate copy Cloudinary has to make and count (see src/lib/cloudinary-url.ts)
    deviceSizes: [640, 1080, 1200],
    imageSizes: [128, 384],
    remotePatterns: [
      ...(mediaHost ? [{ protocol: 'https' as const, hostname: mediaHost }] : []),
      {
        protocol: 'https',
        hostname: 'treasuretrovebygurasim.in',
      },
      {
        protocol: 'https',
        hostname: 'res.cloudinary.com',
      },
    ],
  },
};

export default nextConfig;
