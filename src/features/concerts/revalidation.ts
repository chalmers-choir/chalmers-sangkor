import { fetchWithRequestId } from "@chalmers-choir/logging";
import { createRemoteJWKSet, customFetch, errors, jwtVerify } from "jose";
import { z } from "zod";

import { log } from "@/lib/log";

export const revalidationScope = "api:website.revalidate";

export type RevalidationSettings = {
  /** CSK Hub's issuer, such as https://hub.example/api/auth. */
  issuer: string;
  /** This website's resource identifier: the origin Bookie calls. */
  audience: string;
};

const discoverySchema = z.object({ issuer: z.string(), jwks_uri: z.url() });

/** Hub's issuer without a trailing slash, so `…/api/auth/` matches `…/api/auth`. */
function withoutTrailingSlash(issuer: string) {
  return issuer.replace(/\/+$/, "");
}

const keySets = new Map<string, ReturnType<typeof createRemoteJWKSet>>();

/** Hub's signing keys, found through its discovery document once per issuer. */
async function hubKeys(issuer: string) {
  const known = keySets.get(issuer);
  if (known) return known;

  const response = await fetchWithRequestId(
    `${issuer}/.well-known/openid-configuration`,
  );
  if (!response.ok) {
    throw new Error(`Hub discovery answered ${response.status}.`);
  }
  const discovery = discoverySchema.parse(await response.json());
  if (withoutTrailingSlash(discovery.issuer) !== issuer) {
    throw new Error("Hub discovery names a different issuer.");
  }

  const keys = createRemoteJWKSet(new URL(discovery.jwks_uri), {
    [customFetch]: fetchWithRequestId,
  });
  keySets.set(issuer, keys);
  return keys;
}

/**
 * Checks Bookie's revalidation call: a Hub access token, issued with the
 * client-credentials grant to this website's audience, carrying the
 * revalidation scope. Verified locally against Hub's published keys.
 * Throws when Hub's keys cannot be fetched.
 */
export async function authorizeRevalidation(
  authorization: string | null,
  settings: RevalidationSettings,
): Promise<"allowed" | "unauthorized" | "forbidden"> {
  const token = authorization?.match(/^Bearer ([^\s]+)$/i)?.[1];
  if (!token) {
    log.warn("concerts.revalidation_refused", { reason: "missing_token" });
    return "unauthorized";
  }

  const issuer = withoutTrailingSlash(settings.issuer);
  const keys = await hubKeys(issuer);
  let scope: unknown;
  try {
    const { payload } = await jwtVerify(token, keys, {
      issuer: [issuer, `${issuer}/`],
      audience: settings.audience,
      requiredClaims: ["exp"],
    });
    scope = payload.scope;
  } catch (error) {
    if (error instanceof errors.JOSEError) {
      log.warn("concerts.revalidation_refused", {
        reason: "invalid_token",
        err: error,
      });
      return "unauthorized";
    }
    throw error;
  }

  const scopes = typeof scope === "string" ? scope.split(" ") : [];
  if (scopes.includes(revalidationScope)) return "allowed";
  log.warn("concerts.revalidation_refused", { reason: "missing_scope" });
  return "forbidden";
}
