import "server-only";

import { applicationRuntime } from "@chalmers-choir/runtime";

/** Resolve runtime settings only at startup or after a request, never during the build. */
export function websiteRuntime(
  env: Record<string, string | undefined> = process.env,
) {
  const runtime = applicationRuntime("chalmers-sangkor", env, {
    disposable: env.CHOIR_DISPOSABLE_RUNTIME === "true",
  });
  return {
    ...runtime,
    // Keep the existing optional health field and local presentation when no tier was set.
    reportedEnvironment: env.ENVIRONMENT
      ? runtime.public.environment
      : undefined,
    frameworkDevelopment: env.NODE_ENV === "development",
    frameworkProduction: env.NODE_ENV === "production",
  };
}
