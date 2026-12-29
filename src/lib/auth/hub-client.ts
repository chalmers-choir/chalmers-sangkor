import "server-only";
import type { createHubSignIn } from "@chalmers-choir/auth";
import { fetchWithRequestId } from "@chalmers-choir/logging";

import type { websiteAuth } from "./application-auth";

const callbackPath = "/api/admin/oidc/callback/";

export function hubClient(
  signIn: NonNullable<ReturnType<typeof websiteAuth>["signIn"]>,
) {
  return signIn({
    callbackPath,
    fetchHub: fetchWithRequestId as NonNullable<
      Parameters<typeof createHubSignIn>[1]["fetchHub"]
    >,
  });
}
