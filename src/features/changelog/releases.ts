import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { websiteRuntime } from "@/lib/runtime";

import {
  getCurrentRelease,
  getReleaseHistory,
  validate,
  type Options,
} from "@chalmers-choir/release-notes";

export type Locale = "sv" | "en";
export type Release = ReturnType<typeof getReleaseHistory>[number];

/** Release candidates stay hidden unless the environment is known to show them. */
function currentEnvironment() {
  return websiteRuntime().reportedEnvironment ?? "production";
}

/** The image's version, or the checkout's when it was not built as a release. */
function runningVersion() {
  const { version } = websiteRuntime();
  if (/^\d+\.\d+\.\d+/.test(version)) return version;

  return readFileSync(join(process.cwd(), "VERSION"), "utf8").trim();
}

function readAnnouncements() {
  const directory = join(process.cwd(), "releases");

  return readdirSync(directory)
    .filter((file) => file.endsWith(".json"))
    .map((file) =>
      validate(JSON.parse(readFileSync(join(directory, file), "utf8")), [
        "sv",
        "en",
      ]),
    );
}

/** The running version's release notes, and the history up to it, newest first. */
export function readReleases(
  locale: Locale,
  version = runningVersion(),
  environment: Options["environment"] = currentEnvironment(),
) {
  const releases = readAnnouncements();
  const options = { version, environment, locale, defaultLocale: "sv" };

  return {
    current: getCurrentRelease(releases, options),
    history: getReleaseHistory(releases, options),
  };
}
