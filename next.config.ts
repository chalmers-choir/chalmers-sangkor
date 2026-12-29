import type { NextConfig } from "next";

// next start loads this config again with the running stack’s Bookie origin.
const bookieImages = process.env.BOOKIE_URL
  ? [new URL("/api/events/**", process.env.BOOKIE_URL)]
  : [];

const development = process.env.NODE_ENV === "development";
const localServices = development || process.env.EXPOSE_TESTING_API === "1";

/**
 * `next build` writes these into the build, so they can't depend on the running stack.
 * Next.js's own inline scripts need 'unsafe-inline': a nonce would make every page dynamic.
 * There is no form-action, because the admin sign-in form leads to CSK Hub.
 */
const contentSecurityPolicy = [
  "default-src 'self'",
  `script-src 'self' 'unsafe-inline' https://*.posthog.com${development ? " 'unsafe-eval'" : ""}`,
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob:",
  // Keep existing connectivity until all signed uploads have drained.
  `connect-src 'self' https://*.posthog.com https://*.chalmerssangkor.se${localServices ? " http://127.0.0.1:* ws:" : ""}`,
  "object-src 'none'",
  "base-uri 'self'",
  "frame-ancestors 'none'",
].join("; ");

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
    "@chalmers-choir/api",
    "@chalmers-choir/auth",
    "@chalmers-choir/runtime",
    "@chalmers-choir/logging",
    "@chalmers-choir/storage",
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
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "Content-Security-Policy", value: contentSecurityPolicy },
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "X-Frame-Options", value: "DENY" },
          {
            key: "Referrer-Policy",
            value: "strict-origin-when-cross-origin",
          },
        ],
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
