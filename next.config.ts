import type { NextConfig } from "next";

// next start loads this config again with the running stack’s Bookie origin.
const bookieImages = process.env.BOOKIE_URL
  ? [new URL("/api/events/**", process.env.BOOKIE_URL)]
  : [];

const nextConfig: NextConfig = {
  cacheComponents: true,
  partialPrefetching: false,
  experimental: {
    exposeTestingApiInProductionBuild: process.env.EXPOSE_TESTING_API === "1",
  },
  distDir: process.env.NEXT_DIST_DIR ?? ".next",
  allowedDevOrigins: ["127.0.0.1"],
  serverExternalPackages: ["sharp"],
  // Published as TypeScript source.
  transpilePackages: [
    "@chalmers-choir/logging",
    "@chalmers-choir/maintenance",
    "@chalmers-choir/release-notes",
  ],
  outputFileTracingExcludes: {
    "/*": ["./scripts/media-import/**", "./tests/**"],
  },
  trailingSlash: true,
  // About and the choirs moved under Sidor in the admin.
  async redirects() {
    return [
      {
        source: "/admin/about/:path*",
        destination: "/admin/pages/about/:path*",
        permanent: false,
      },
      {
        source: "/admin/choirs/:id/:path*",
        destination: "/admin/pages/choirs/:id/:path*",
        permanent: false,
      },
      {
        source: "/admin/choirs/",
        destination: "/admin/pages/",
        permanent: false,
      },
    ];
  },
  images: {
    minimumCacheTTL: 60,
    formats: ["image/webp"],
    remotePatterns: bookieImages,
    // The server tests serve a stand-in Bookie from 127.0.0.1.
    dangerouslyAllowLocalIP: process.env.EXPOSE_TESTING_API === "1",
  },
  reactCompiler: true,
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
