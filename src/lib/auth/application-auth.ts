import { applicationAuth } from "@chalmers-choir/auth";

type Settings = Record<string, string | undefined>;

// Preserves the website's existing access-removal window, including emergency access.
export const sessionLifetimeMs = 8 * 60 * 60 * 1000;

function configureAuth(env: Settings) {
  const disposable =
    env.CHOIR_DISPOSABLE_DATABASE === "true" &&
    ["localhost", "127.0.0.1", "[::1]"].includes(
      URL.parse(env.DATABASE_URL ?? "")?.hostname ?? "",
    );

  return applicationAuth("chalmers-sangkor", env, {
    hub: "optional",
    cookies: "required",
    sessionLifetimeMs,
    local: { hub: "optional", disposable },
  });
}

let configured: ReturnType<typeof configureAuth> | undefined;

/** Runtime settings are validated at startup. Test/diagnostic inputs remain independent. */
export function websiteAuth(env: Settings = process.env) {
  if (env === process.env) return (configured ??= configureAuth(env));
  return configureAuth(env);
}
