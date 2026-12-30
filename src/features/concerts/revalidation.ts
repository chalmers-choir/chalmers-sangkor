import {
  createServiceVerifier,
  TokenVerificationError,
} from "@chalmers-choir/api";
import { fetchWithRequestId } from "@chalmers-choir/logging";

import { log } from "@/lib/log";

export const revalidationScope = "api:website.revalidate";

export type RevalidationSettings = {
  /** Exact same-tier CSK Hub issuer, or an explicitly local disposable fixture. */
  issuer: string;
  /** This website's canonical origin. */
  audience: string;
  loopback?: "local" | "disposable";
};

let cached:
  | {
      settings: RevalidationSettings;
      verify: ReturnType<typeof createServiceVerifier>;
    }
  | undefined;

/** Reuse discovery and JWKS within this process, never across issuers or resources. */
function verifier(settings: RevalidationSettings) {
  if (
    cached?.settings.issuer === settings.issuer &&
    cached.settings.audience === settings.audience &&
    cached.settings.loopback === settings.loopback
  )
    return cached.verify;
  const verify = createServiceVerifier(
    {
      issuer: settings.issuer,
      resource: settings.audience,
      scope: revalidationScope,
    },
    {
      fetch: fetchWithRequestId,
      allowLoopbackHttp: settings.loopback !== undefined,
      disposable: settings.loopback === "disposable",
    },
  );
  cached = { settings: { ...settings }, verify };
  return verify;
}

/** This scope permits a Hub-authenticated machine, never a login or delegated user token. */
export async function authorizeRevalidation(
  authorization: string | null,
  settings: RevalidationSettings,
): Promise<"allowed" | "unauthorized" | "forbidden"> {
  try {
    await verifier(settings)(authorization);
    return "allowed";
  } catch (error) {
    if (!(error instanceof TokenVerificationError)) throw error;
    if (error.code === "invalid_token") {
      log.warn("concerts.revalidation_refused", { reason: "invalid_token" });
      return "unauthorized";
    }
    if (error.code === "insufficient_scope") {
      log.warn("concerts.revalidation_refused", { reason: "missing_scope" });
      return "forbidden";
    }
    // The route returns 503 for unavailable discovery or JWKS, not an incorrect 401.
    throw error;
  }
}
