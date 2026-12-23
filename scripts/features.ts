import { readAppOrigin } from "../src/lib/app-origin";

type Settings = Record<string, string | undefined>;

const features = [
  ["Database", "DATABASE_URL"],
  ["Public site", "APP_ORIGIN"],
  [
    "Image storage",
    "S3_ENDPOINT",
    "S3_BUCKET",
    "S3_ACCESS_KEY_ID",
    "S3_SECRET_ACCESS_KEY",
  ],
  ["Hub sign-in", "OIDC_ISSUER", "OIDC_CLIENT_ID", "OIDC_CLIENT_SECRET"],
  ["Concerts from Bookie", "BOOKIE_URL"],
  ["Concert revalidation", "REVALIDATION_TOKEN_ISSUER", "APP_ORIGIN"],
  ["Analytics", "NEXT_PUBLIC_POSTHOG_KEY", "NEXT_PUBLIC_POSTHOG_HOST"],
];

function valid(name: string, value: string) {
  if (!value.trim()) return false;
  if (name === "DATABASE_URL")
    return ["postgres:", "postgresql:"].includes(
      URL.parse(value)?.protocol ?? "",
    );
  if (
    ![
      "APP_ORIGIN",
      "S3_ENDPOINT",
      "OIDC_ISSUER",
      "BOOKIE_URL",
      "REVALIDATION_TOKEN_ISSUER",
      "NEXT_PUBLIC_POSTHOG_HOST",
    ].includes(name)
  )
    return true;
  const url = URL.parse(value);
  if (!url || !["https:", "http:"].includes(url.protocol)) return false;
  if (name === "OIDC_ISSUER")
    return (
      url.protocol === "https:" &&
      !url.search &&
      !url.hash &&
      !url.username &&
      !url.password
    );
  if (name === "REVALIDATION_TOKEN_ISSUER")
    return (
      url.protocol === "https:" ||
      ["localhost", "127.0.0.1", "[::1]"].includes(url.hostname)
    );
  return true;
}

/** Configuration only. Do not include values or exceptions from URL parsing. */
export function featureReport(settings: Settings) {
  const env: Settings = { ...settings, APP_ORIGIN: readAppOrigin(settings) };
  return features
    .map(([label, ...keys]) => {
      const missing = keys.filter((key) => !env[key]);
      const invalid = keys.filter((key) => env[key] && !valid(key, env[key]!));
      const reasons = [];
      if (missing.length) reasons.push("missing " + missing.join(", "));
      if (invalid.length) reasons.push("invalid " + invalid.join(", "));
      return reasons.length
        ? `✗ ${label.padEnd(24)} ${reasons.join(" · ")}`
        : `✓ ${label}`;
    })
    .join("\n");
}

/** The feature report by line. Throws when the site cannot run with these settings. */
export function startupReport(settings: Settings) {
  const env: Settings = {
    ...settings,
    APP_ORIGIN: readAppOrigin(settings),
  };
  const required = [
    "DATABASE_URL",
    "APP_ORIGIN",
    "S3_ENDPOINT",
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
  return featureReport(env).split("\n");
}
