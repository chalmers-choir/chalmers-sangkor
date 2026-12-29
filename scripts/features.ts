import { applicationStorage } from "@chalmers-choir/storage";
import type { ApplicationRuntime } from "@chalmers-choir/runtime";

import { websiteAuth } from "../src/lib/auth/application-auth";

type Settings = Record<string, string | undefined>;

const features = [
  ["Database", "DATABASE_URL"],
  [
    "Image storage",
    "S3_ENDPOINT",
    "S3_REGION",
    "S3_BUCKET",
    "S3_ACCESS_KEY_ID",
    "S3_SECRET_ACCESS_KEY",
  ],
  ["Concerts from Bookie", "BOOKIE_URL"],
  ["Concert revalidation", "REVALIDATION_TOKEN_ISSUER", "APP_ORIGIN"],
  ["Analytics", "NEXT_PUBLIC_POSTHOG_KEY", "NEXT_PUBLIC_POSTHOG_HOST"],
  ["Statistics in the admin", "POSTHOG_PROJECT_ID", "POSTHOG_API_KEY"],
];

function valid(name: string, value: string) {
  if (!value.trim()) return false;
  if (name === "DATABASE_URL")
    return ["postgres:", "postgresql:"].includes(
      URL.parse(value)?.protocol ?? "",
    );
  if (
    ![
      "BOOKIE_URL",
      "REVALIDATION_TOKEN_ISSUER",
      "NEXT_PUBLIC_POSTHOG_HOST",
    ].includes(name)
  )
    return true;
  const url = URL.parse(value);
  if (!url || !["https:", "http:"].includes(url.protocol)) return false;
  if (name === "REVALIDATION_TOKEN_ISSUER")
    return (
      url.protocol === "https:" ||
      ["localhost", "127.0.0.1", "[::1]"].includes(url.hostname)
    );
  return true;
}

/** Configuration only. Do not include values or exceptions from URL parsing. */
function featureLines(env: Settings, runtime?: ApplicationRuntime) {
  return features.map(([label, ...keys]) => {
    const missing = keys.filter((key) => !env[key]);
    const invalid = keys.filter((key) => env[key] && !valid(key, env[key]!));
    const reasons = [];
    if (missing.length) reasons.push("missing " + missing.join(", "));
    if (invalid.length) reasons.push("invalid " + invalid.join(", "));
    if (label === "Image storage" && !reasons.length) {
      try {
        applicationStorage("chalmers-sangkor", env, {
          local: "required",
          runtime,
        });
      } catch {
        reasons.push("invalid storage binding");
      }
    }
    return reasons.length
      ? `✗ ${label.padEnd(24)} ${reasons.join(" · ")}`
      : `✓ ${label}`;
  });
}

function authLines(auth: ReturnType<typeof websiteAuth>) {
  return ["✓ Public site", "✓ Session cookies", auth.status];
}

export function featureReport(env: Settings) {
  let auth: string[];
  try {
    auth = authLines(websiteAuth(env));
  } catch (error) {
    auth = [
      "✗ Authentication: " +
        (error instanceof Error ? error.message : "invalid settings"),
    ];
  }
  return [...auth, ...featureLines(env)].join("\n");
}

/** The feature report by line. Throws when the site cannot run with these settings. */
export function startupReport(env: Settings, runtime?: ApplicationRuntime) {
  const required = [
    "DATABASE_URL",
    "S3_ENDPOINT",
    "S3_REGION",
    "S3_BUCKET",
    "S3_ACCESS_KEY_ID",
    "S3_SECRET_ACCESS_KEY",
  ];
  const missing = required.filter((name) => !env[name]);
  const invalid = features.flatMap(([, ...keys]) =>
    keys.filter((name) => env[name] && !valid(name, env[name]!)),
  );
  if (missing.length || invalid.length)
    throw new Error(
      "Check settings: " + [...new Set([...missing, ...invalid])].join(", "),
    );
  const auth = websiteAuth(env, runtime);
  applicationStorage("chalmers-sangkor", env, { local: "required", runtime });
  return [...authLines(auth), ...featureLines(env, runtime)];
}
