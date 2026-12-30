import {
  createServiceVerifier,
  TokenVerificationError,
} from "@chalmers-choir/api";
import { fetchWithRequestId } from "@chalmers-choir/logging";
import {
  readRemoteCommandRequest,
  RemoteCommandRejection,
  type RemoteCommandAudit,
} from "@chalmers-choir/maintenance/commands";
import {
  describeDiagnostics,
  type ReadDiagnosticDescriptor,
} from "@chalmers-choir/maintenance/diagnostics";
import type { ApplicationRuntime } from "@chalmers-choir/runtime";

import type { managedImages } from "@/features/media/storage";

import { storageDiagnostics } from "./diagnostics";
import type { FeatureObservation } from "./feature-observations";
import {
  isMaintenanceCommand,
  storageCleanupId,
  storageCleanupScope,
  websiteMaintenance,
} from "./maintenance";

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
type Files = Pick<ReturnType<typeof managedImages>, "diagnostics" | "cleanup">;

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
  audit?: (event: RemoteCommandAudit) => void,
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
  const verifyCleanup = createServiceVerifier(
    { issuer, resource: runtime.origin, scope: storageCleanupScope },
    { fetch },
  );
  const identity = { ...runtime.public, environment: runtime.environment };
  const diagnostics = storageDiagnostics(files);
  const maintenance = websiteMaintenance(identity, files, audit);

  return async (request: Request, path: string[]) => {
    const write = request.method === "POST";
    if (write) {
      if (!isMaintenanceCommand(path)) return methodNotAllowed();
      if (path[1] !== storageCleanupId)
        return reply({ code: "not_found" }, 404);
    } else if (request.method !== "GET") return methodNotAllowed();

    let service: Awaited<ReturnType<typeof verify>>;
    try {
      service = await (write ? verifyCleanup : verify)(
        request.headers.get("authorization"),
      );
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

    if (write) {
      try {
        const command = await readRemoteCommandRequest(request);
        return reply(
          await maintenance.execute(
            storageCleanupId,
            command,
            service.clientId,
          ),
        );
      } catch (error) {
        if (error instanceof RemoteCommandRejection)
          return reply({ code: error.reason }, error.status);
        return reply({ code: "maintenance_unavailable" }, 503);
      }
    }

    switch (path.join("/")) {
      case "maintenance":
        return reply(maintenance.catalog());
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
