import "server-only";
import { createHubSignIn, type HubConfig } from "@chalmers-choir/auth";
import { fetchWithRequestId } from "@chalmers-choir/logging";

const callbackPath = "/api/admin/oidc/callback/";

export function hubClient(settings: HubConfig) {
  return createHubSignIn(settings, {
    callbackPath,
    fetchHub: fetchWithRequestId as NonNullable<
      Parameters<typeof createHubSignIn>[1]["fetchHub"]
    >,
  });
}
