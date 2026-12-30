import "server-only";

import { websiteRuntime } from "@/lib/runtime";

import type { RevalidationSettings } from "./revalidation";

function isLoopback(url: URL) {
  return ["localhost", "127.0.0.1", "[::1]"].includes(url.hostname);
}

/** Keep machine authorization independent of the website's optional Hub Login Client. */
export function revalidationSettings(
  env: Record<string, string | undefined> = process.env,
): RevalidationSettings | null {
  const configured = env.REVALIDATION_TOKEN_ISSUER;
  const issuer = configured && URL.parse(configured);
  if (
    !issuer ||
    issuer.username ||
    issuer.password ||
    issuer.search ||
    issuer.hash ||
    issuer.pathname !== "/api/auth"
  )
    return null;
  const runtime = websiteRuntime(env);
  if (!runtime.origin) return null;

  if (runtime.mode === "deployed") {
    const prefix =
      runtime.environment === "production"
        ? ""
        : runtime.environment === "staging"
          ? "staging-"
          : "dev-";
    const expected = `https://${prefix}portal.chalmerssangkor.se/api/auth`;
    if (configured !== expected) return null;
    return { issuer: expected, audience: runtime.origin };
  }

  // Shared API permits HTTP only for opted-in loopback fixtures, never a deployed website.
  if (
    !isLoopback(issuer) ||
    !isLoopback(new URL(runtime.origin)) ||
    !["http:", "https:"].includes(issuer.protocol) ||
    configured !== issuer.href
  )
    return null;
  if (env.NODE_ENV === "production") {
    const database = URL.parse(env.DATABASE_URL ?? "");
    if (
      env.CHOIR_DISPOSABLE_DATABASE !== "true" ||
      !database ||
      !["postgres:", "postgresql:"].includes(database.protocol) ||
      !isLoopback(database)
    )
      return null;
  }
  return {
    issuer: issuer.href,
    audience: runtime.origin,
    loopback: env.NODE_ENV === "production" ? "disposable" : "local",
  };
}
