import "server-only";
import { readHubConfig } from "@chalmers-choir/auth";

export function hubOidcSettings() {
  // The production-image tests have an explicitly disposable loopback origin.
  // Actual hosted origins must be HTTPS. No Hub configuration is needed for emergency access.
  const env = process.env;
  const local =
    env.CHOIR_DISPOSABLE_DATABASE === "true" &&
    ["localhost", "127.0.0.1", "[::1]"].includes(
      URL.parse(env.APP_ORIGIN ?? "")?.hostname ?? "",
    );
  return (
    readHubConfig(local ? { ...env, NODE_ENV: "development" } : env) ?? null
  );
}
