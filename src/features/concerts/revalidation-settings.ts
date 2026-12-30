import { applicationApi } from "@chalmers-choir/api";
import { fetchWithRequestId } from "@chalmers-choir/logging";
import {
  configuredHubIssuer,
  type ApplicationRuntime,
} from "@chalmers-choir/runtime";

import { websiteRuntime } from "@/lib/runtime-settings";

import { bookieOrigin } from "./feed";
import { revalidationScope } from "./revalidation";

type Env = Record<string, string | undefined>;

function loopback(url: URL | null) {
  return !!url && ["localhost", "127.0.0.1", "[::1]"].includes(url.hostname);
}

/** Receive-only integration. A local login issuer must not activate a deployed capability. */
export function createRevalidationVerifier(
  env: Env,
  runtime?: ApplicationRuntime,
) {
  try {
    if (!bookieOrigin(env.BOOKIE_URL)) return;
    runtime ??= websiteRuntime(env);
    const transport = { fetch: fetchWithRequestId };
    if (runtime.mode === "deployed")
      return applicationApi(runtime, { env }).verifier(
        revalidationScope,
        transport,
      );

    const database = URL.parse(env.DATABASE_URL ?? "");
    const disposable =
      runtime.mode === "test" &&
      env.NODE_ENV === "production" &&
      env.CHOIR_DISPOSABLE_RUNTIME === "true" &&
      env.CHOIR_DISPOSABLE_DATABASE === "true" &&
      database &&
      ["postgres:", "postgresql:"].includes(database.protocol) &&
      loopback(database);
    if (env.NODE_ENV === "production" && !disposable) return;

    // The production-build test stub uses HTTP while Login Client fixtures require HTTPS.
    // This distinct fixture-only issuer is never consulted in a deployed runtime.
    const issuer =
      (disposable && env.CHOIR_TEST_REVALIDATION_ISSUER) ||
      configuredHubIssuer(env);
    const parsed = URL.parse(issuer ?? "");
    if (!issuer || !loopback(parsed) || parsed?.pathname !== "/api/auth")
      return;
    return applicationApi(runtime, {
      env: { NODE_ENV: env.NODE_ENV, HUB_ISSUER: issuer },
      local: { allowLoopbackHttp: true, disposable: !!disposable },
    }).verifier(revalidationScope, transport);
  } catch {
    return undefined;
  }
}

let verifier: ReturnType<typeof createRevalidationVerifier>;

/** Reuse discovery and signing keys for the process's immutable runtime settings. */
export function revalidationVerifier() {
  return (verifier ??= createRevalidationVerifier(process.env));
}
