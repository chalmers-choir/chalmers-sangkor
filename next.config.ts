import type { NextConfig } from "next";

// Concert images come from Bookie, whose base URL is read at build time.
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
  serverExternalPackages: ["@vercel/blob", "sharp"],
  outputFileTracingExcludes: {
    "/*": ["./scripts/media-import/**", "./tests/**"],
  },
  trailingSlash: true,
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
