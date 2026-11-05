import type { NextConfig } from "next";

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
  images: { minimumCacheTTL: 60, formats: ["image/webp"] },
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
