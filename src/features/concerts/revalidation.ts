import { createRemoteJWKSet, errors, jwtVerify } from "jose";
import { z } from "zod";

export const revalidationScope = "api:website.revalidate";

export type RevalidationSettings = {
  /** CSK Hub's issuer, such as https://hub.example/api/auth. */
  issuer: string;
  /** This website's resource identifier: the origin Bookie calls. */
  audience: string;
};

const discoverySchema = z.object({ issuer: z.string(), jwks_uri: z.url() });

const keySets = new Map<string, ReturnType<typeof createRemoteJWKSet>>();

/** Hub's signing keys, found through its discovery document once per issuer. */
async function hubKeys(issuer: string) {
  const known = keySets.get(issuer);
  if (known) return known;

  const response = await fetch(`${issuer}/.well-known/openid-configuration`);
  if (!response.ok) {
    throw new Error(`Hub discovery answered ${response.status}.`);
  }
  const discovery = discoverySchema.parse(await response.json());
  if (discovery.issuer !== issuer) {
    throw new Error("Hub discovery names a different issuer.");
  }

  const keys = createRemoteJWKSet(new URL(discovery.jwks_uri));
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
  if (!token) return "unauthorized";

  const keys = await hubKeys(settings.issuer);
  let scope: unknown;
  try {
    const { payload } = await jwtVerify(token, keys, {
      issuer: settings.issuer,
      audience: settings.audience,
      requiredClaims: ["exp"],
    });
    scope = payload.scope;
  } catch (error) {
    if (error instanceof errors.JOSEError) return "unauthorized";
    throw error;
  }

  const scopes = typeof scope === "string" ? scope.split(" ") : [];
  return scopes.includes(revalidationScope) ? "allowed" : "forbidden";
}
