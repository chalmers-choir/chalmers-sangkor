import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  output: process.env.BUILD_STANDALONE === "1" ? "standalone" : undefined,
  // Resolve existence checks in metadata before committing an HTTP 200 shell.
  htmlLimitedBots: /.*/,
  cacheComponents: true,
  partialPrefetching: false,
  experimental: {
    proxyClientMaxBodySize: "12mb",
    exposeTestingApiInProductionBuild: process.env.EXPOSE_TESTING_API === "1",
  },
  distDir: process.env.NEXT_DIST_DIR ?? ".next",
  allowedDevOrigins: ["127.0.0.1"],
  serverExternalPackages: ["sharp"],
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
