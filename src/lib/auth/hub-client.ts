import "server-only";
import { createHubSignIn, type HubConfig } from "@chalmers-choir/auth";
import { fetchWithRequestId } from "@chalmers-choir/logging";

import { serverDatabase } from "@/db/server";
import { consumeLogin } from "./replay";

const callbackPath = "/api/admin/oidc/callback/";

export function hubClient(settings: HubConfig) {
  return createHubSignIn(settings, {
    callbackPath,
    fetchHub: fetchWithRequestId as NonNullable<
      Parameters<typeof createHubSignIn>[1]["fetchHub"]
    >,
    consumeLogin: (digest, expiry) =>
      consumeLogin(serverDatabase(), digest, expiry),
  });
}
