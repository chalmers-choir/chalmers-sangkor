import { applicationApi, TokenVerificationError } from "@chalmers-choir/api";

import { log } from "@/lib/log";

export const revalidationScope = "api:website.revalidate";
type ServiceVerifier = ReturnType<
  ReturnType<typeof applicationApi>["verifier"]
>;

/** This scope permits a Hub-authenticated machine, never a login or delegated user token. */
export async function authorizeRevalidation(
  authorization: string | null,
  verify: ServiceVerifier,
): Promise<"allowed" | "unauthorized" | "forbidden"> {
  try {
    await verify(authorization);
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
