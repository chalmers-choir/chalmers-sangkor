import "server-only";

import type { RevalidationSettings } from "./revalidation";
import { websiteRuntime } from "@/lib/runtime";

function isLoopback(url: URL) {
  return ["localhost", "127.0.0.1", "[::1]"].includes(url.hostname);
}

/**
 * CSK Hub's issuer from `REVALIDATION_TOKEN_ISSUER`, and this site's origin
 * from `APP_ORIGIN` as the token audience. Null when either is missing.
 */
export function revalidationSettings(): RevalidationSettings | null {
  const issuer = URL.parse(process.env.REVALIDATION_TOKEN_ISSUER ?? "");
  if (!issuer) return null;
  const { origin } = websiteRuntime();
  if (!origin) return null;

  // Plain http is only for a Hub on this machine, as in tests.
  if (issuer.protocol !== "https:" && !isLoopback(issuer)) return null;

  return {
    issuer: process.env.REVALIDATION_TOKEN_ISSUER!,
    audience: origin,
  };
}
