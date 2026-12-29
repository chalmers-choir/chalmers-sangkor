import {
  createServiceVerifier,
  TokenVerificationError,
} from "@chalmers-choir/api";
import { fetchWithRequestId } from "@chalmers-choir/logging";
import {
  describeDiagnostics,
  type ReadDiagnosticDescriptor,
} from "@chalmers-choir/maintenance/diagnostics";
import type { ApplicationRuntime } from "@chalmers-choir/runtime";

import { storageDiagnostics } from "./diagnostics";
import type { FeatureObservation } from "./feature-observations";

export const diagnosticsScope = "api:chalmers-sangkor.diagnostics.read";
const environments = ["development", "staging", "production"] as const;
const descriptors = [
  {
    id: "storage",
    label: "Managed files",
    description:
      "Live and non-live managed rows, cleanup eligibility and deferred retries.",
    effect: "read",
    environments,
  },
  {
    id: "storage-inventory",
    label: "Bucket inventory",
    description:
      "Bounded, approximate bucket counts and bytes; partial scans report observed totals.",
    effect: "read",
    environments,
  },
] satisfies readonly ReadDiagnosticDescriptor[];

type VerifierFetch = NonNullable<
  Parameters<typeof createServiceVerifier>[1]
>["fetch"];
type Files = NonNullable<Parameters<typeof storageDiagnostics>[0]>;

function reply(
  value: unknown,
  status = 200,
  headers: Record<string, string> = {},
) {
  return Response.json(value, {
    status,
    headers: { "Cache-Control": "no-store", ...headers },
  });
}

export function methodNotAllowed() {
  return reply({ code: "method_not_allowed" }, 405, { Allow: "GET" });
}

export function diagnosticsDisabled() {
  return reply({ code: "diagnostics_disabled" }, 503);
}

/** Use the validated sign-in issuer and this environment's exact origin; not cookies or client IDs. */
export function createOpsReceiver(
  runtime: ApplicationRuntime,
  issuer: string | undefined,
  checks: () => Promise<FeatureObservation[]>,
  files: Files,
  fetch: VerifierFetch = fetchWithRequestId,
) {
  if (
    runtime.appId !== "chalmers-sangkor" ||
    runtime.mode !== "deployed" ||
    !issuer
  )
    return undefined;
  const verify = createServiceVerifier(
    { issuer, resource: runtime.origin, scope: diagnosticsScope },
    { fetch },
  );
  const diagnostics = storageDiagnostics(files);

  return async (request: Request, path: string[]) => {
    if (request.method !== "GET") return methodNotAllowed();
    try {
      await verify(request.headers.get("authorization"));
    } catch (error) {
      const code =
        error instanceof TokenVerificationError
          ? error.code
          : "hub_unavailable";
      if (code === "invalid_token")
        return reply({ code }, 401, {
          "WWW-Authenticate": 'Bearer error="invalid_token"',
        });
      if (code === "insufficient_scope") return reply({ code }, 403);
      return reply({ code }, 503);
    }

    const identity = { ...runtime.public, environment: runtime.environment };
    switch (path.join("/")) {
      case "feature-health":
        return reply({ runtime: identity, checks: await checks() });
      case "diagnostics":
        return reply({
          runtime: identity,
          diagnostics: describeDiagnostics(descriptors, runtime.environment),
        });
      case "diagnostics/storage":
        return reply({
          runtime: identity,
          result: await diagnostics.storage(),
        });
      case "diagnostics/storage-inventory":
        return reply({
          runtime: identity,
          result: await diagnostics.inventory(),
        });
      default:
        return reply({ code: "not_found" }, 404);
    }
  };
}
