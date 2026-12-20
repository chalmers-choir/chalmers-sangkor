import { expect, test } from "bun:test";

import { featureReport } from "../../scripts/features";
import { target } from "../../scripts/maintenance";

test("feature diagnostics name missing and invalid settings without exposing values", () => {
  const report = featureReport({
    DATABASE_URL: "postgres://user:private@localhost/db",
    OIDC_ISSUER: "http://private.example",
    OIDC_CLIENT_SECRET: "private",
    BOOKIE_URL: "https://private.example",
    S3_SECRET_ACCESS_KEY: "private",
  });
  expect(report).toContain("✓ Database");
  expect(report).toContain("✓ Concerts from Bookie");
  expect(report).toContain("missing OIDC_CLIENT_ID");
  expect(report).toContain("invalid OIDC_ISSUER");
  expect(report).toContain("missing S3_ENDPOINT");
  expect(report).not.toContain("private");
});

test("Hub and revalidation are independently configured", () => {
  const report = featureReport({
    OIDC_ISSUER: "https://hub.example",
    OIDC_CLIENT_ID: "id",
    OIDC_CLIENT_SECRET: "secret",
  });
  expect(report).toContain("✓ Hub sign-in");
  expect(report).toContain("✗ Concert revalidation");
  expect(report).toContain("missing REVALIDATION_TOKEN_ISSUER, SITE_URL");
});

test("the target label distinguishes production, staging and unknown hosts", () => {
  expect(target("https://chalmerssangkor.se")).toBe("PRODUCTION");
  expect(target("https://staging.chalmerssangkor.se")).toBe("STAGING");
  expect(target("https://unknown.example")).toStartWith("UNKNOWN");
});

test("noninteractive help never prompts and writes require explicit confirmation", () => {
  for (const args of [
    [],
    ["cache", "clear"],
    ["db", "seed"],
    ["owner", "create", "owner@example.test"],
  ]) {
    const result = Bun.spawnSync([process.execPath, "cli.ts", ...args], {
      stdin: "ignore",
      stdout: "pipe",
    });
    expect(result.exitCode).toBe(args.length ? 2 : 0);
    expect(result.stdout.toString()).toContain("cache clear --yes");
  }
});
