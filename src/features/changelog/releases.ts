import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

import {
  getReleaseHistory,
  validate,
  type Options,
} from "@chalmers-choir/release-notes";

export type Locale = "sv" | "en";
export type Release = ReturnType<typeof getReleaseHistory>[number];

const environments = [
  "production",
  "staging",
  "preview",
  "development",
  "test",
] as const satisfies Options["environment"][];

/** Release candidates stay hidden unless the environment is known to show them. */
function currentEnvironment() {
  return (
    environments.find((name) => name === process.env.ENVIRONMENT) ??
    "production"
  );
}

/** The image's version, or the checkout's when it was not built as a release. */
function runningVersion() {
  const version = process.env.APP_VERSION ?? "";
  if (/^\d+\.\d+\.\d+/.test(version)) return version;

  return readFileSync(join(process.cwd(), "VERSION"), "utf8").trim();
}

/** Release notes up to the running version, newest first. */
export function readReleases(
  locale: Locale,
  version = runningVersion(),
  environment: Options["environment"] = currentEnvironment(),
) {
  const directory = join(process.cwd(), "releases");
  const releases = readdirSync(directory)
    .filter((file) => file.endsWith(".json"))
    .map((file) =>
      validate(JSON.parse(readFileSync(join(directory, file), "utf8")), [
        "sv",
        "en",
      ]),
    );

  return getReleaseHistory(releases, {
    version,
    environment,
    locale,
    defaultLocale: "sv",
  });
}
