import { applicationAuth } from "@chalmers-choir/auth";
import type { ApplicationRuntime } from "@chalmers-choir/runtime";
import { websiteRuntime } from "../runtime-settings";

type Settings = Record<string, string | undefined>;

// Preserves the website's existing access-removal window, including emergency access.
export const sessionLifetimeMs = 8 * 60 * 60 * 1000;

function configureAuth(env: Settings, runtime?: ApplicationRuntime) {
  const disposable =
    env.CHOIR_DISPOSABLE_DATABASE === "true" &&
    ["localhost", "127.0.0.1", "[::1]"].includes(
      URL.parse(env.DATABASE_URL ?? "")?.hostname ?? "",
    );

  return applicationAuth(runtime ?? "chalmers-sangkor", env, {
    hub: "optional",
    cookies: "required",
    sessionLifetimeMs,
    local: { hub: "optional", disposable },
  });
}

let configured: ReturnType<typeof configureAuth> | undefined;

/** Request paths use validated runtime settings; independent CLI diagnostics can pass partial env. */
export function websiteAuth(env?: Settings, runtime?: ApplicationRuntime) {
  if (env === undefined || (env === process.env && runtime))
    return (configured ??= configureAuth(
      process.env,
      runtime ?? websiteRuntime(),
    ));
  return configureAuth(env, runtime);
}
