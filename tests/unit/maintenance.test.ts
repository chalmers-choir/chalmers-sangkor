import { expect, test } from "bun:test";

import { featureReport, startupReport } from "../../scripts/features";
import { target } from "../../scripts/maintenance";
import { websiteRuntime } from "../../src/lib/runtime-settings";

test("feature diagnostics name missing and invalid settings without exposing values", () => {
  const report = featureReport({
    DATABASE_URL: "postgres://user:private@localhost/db",
    ENVIRONMENT: "staging",
    APP_ORIGIN: "https://staging.chalmerssangkor.se",
    COOKIE_SECRET: "c".repeat(32),
    OIDC_ISSUER: "http://private.example",
    OIDC_CLIENT_SECRET: "private",
    BOOKIE_URL: "https://private.example",
    S3_SECRET_ACCESS_KEY: "private",
  });
  expect(report).toContain("✓ Database");
  expect(report).toContain("✓ Concerts from Bookie");
  expect(report).toContain("Missing OIDC_CLIENT_ID");
  expect(
    featureReport({
      ENVIRONMENT: "staging",
      APP_ORIGIN: "https://staging.chalmerssangkor.se",
      COOKIE_SECRET: "c".repeat(32),
      OIDC_ISSUER: "http://private.example",
      OIDC_CLIENT_ID: "id",
      OIDC_CLIENT_SECRET: "secret",
    }),
  ).toContain("Invalid OIDC_ISSUER");
  expect(report).toContain("missing S3_ENDPOINT");
  expect(report).not.toContain("private");
});

test("Hub and revalidation are independently configured", () => {
  const report = featureReport({
    ENVIRONMENT: "staging",
    APP_ORIGIN: "https://staging.chalmerssangkor.se",
    OIDC_ISSUER: "https://staging-portal.chalmerssangkor.se/api/auth",
    OIDC_CLIENT_ID: "id",
    OIDC_CLIENT_SECRET: "secret",
    COOKIE_SECRET: "c".repeat(32),
  });
  expect(report).toContain("✓ Hub sign-in");
  expect(report).toContain("✗ Concert revalidation");
  expect(report).toContain("missing REVALIDATION_TOKEN_ISSUER");
  const machineOnly = featureReport({
    ENVIRONMENT: "staging",
    APP_ORIGIN: "https://staging.chalmerssangkor.se",
    COOKIE_SECRET: "c".repeat(32),
    REVALIDATION_TOKEN_ISSUER:
      "https://staging-portal.chalmerssangkor.se/api/auth",
  });
  expect(machineOnly).toContain("Hub sign-in disabled");
  expect(machineOnly).toContain("✓ Concert revalidation");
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

function simpleMenu(input: string) {
  const result = Bun.spawnSync([process.execPath, "cli.ts", "--simple"], {
    stdin: Buffer.from(input),
    stdout: "pipe",
    stderr: "pipe",
    env: {
      ...process.env,
      DATABASE_URL: "invalid",
      APP_ORIGIN: "http://localhost",
    },
    timeout: 5000,
  });
  expect(result.exitCode).toBe(0);
  expect(result.stderr.toString()).toBe("");
  const output = result.stdout.toString();
  expect(output).not.toMatch(/[\x1b\r]/);
  expect(output).toEndWith("Console closed.\n");
  return output;
}

test("simple mode accepts numbered choices, retries invalid input and supports Back", () => {
  const output = simpleMenu("0\r\n1\r\n4\r\n2\r\n1\r\n5\r\n");
  expect(output).toContain("4. Back");
  expect(output).toContain("one-shot migrate service");
});

test("simple mode validates owner email and defaults to cancelling writes", () => {
  const output = simpleMenu("4\n1\nbad\nowner@example.test\n\n5\n");
  expect(output).toContain("Enter an email address");
  expect(output).toContain(
    "LOCAL · Grant website owner access for owner@example.test? [y/N]",
  );
  expect(output).toContain("5. Exit");
});

test("closing simple input at confirmation exits safely", () => {
  expect(simpleMenu("3\n1\n")).toContain("on the next request? [y/N]");
});

test("startup requires storage and rejects malformed optional settings", () => {
  const env = {
    DATABASE_URL: "postgres://localhost/site",
    APP_ORIGIN: "https://staging.chalmerssangkor.se",
    ENVIRONMENT: "staging",
    COOKIE_SECRET: "c".repeat(32),
    S3_ENDPOINT: "https://staging-s3.chalmerssangkor.se",
    S3_REGION: "garage",
    S3_BUCKET: "chalmers-sangkor",
    S3_ACCESS_KEY_ID: "id",
    S3_SECRET_ACCESS_KEY: "private",
  };
  expect(startupReport(env).join("\n")).toContain("✗ Concerts from Bookie");
  expect(startupReport(env).join("\n")).not.toContain("private");
  expect(() => startupReport({ ...env, OIDC_CLIENT_ID: "partial" })).toThrow(
    "OIDC_ISSUER",
  );
  expect(() => startupReport({ ...env, S3_BUCKET: "" })).toThrow("S3_BUCKET");
  expect(() => startupReport({ ...env, S3_BUCKET: "bookie" })).toThrow(
    "S3_BUCKET",
  );
  expect(featureReport({ ...env, S3_BUCKET: "bookie" })).toContain(
    "invalid storage binding",
  );
  expect(() => startupReport({ ...env, COOKIE_SECRET: "" })).toThrow(
    "COOKIE_SECRET",
  );
  expect(() =>
    startupReport({ ...env, OIDC_CLIENT_SECRET: env.COOKIE_SECRET }),
  ).toThrow("COOKIE_SECRET");
  expect(() =>
    startupReport({ ...env, APP_ORIGIN: "http://site.example" }),
  ).toThrow("APP_ORIGIN");
  expect(() =>
    startupReport({
      ...env,
      OIDC_ISSUER: "http://hub.example",
      OIDC_CLIENT_ID: "website",
      OIDC_CLIENT_SECRET: "client-secret",
    }),
  ).toThrow("OIDC_ISSUER");
});

test("migration status is discoverable and fails closed without a database", () => {
  expect(simpleMenu("2\n4\n5\n")).toContain("Check migration markers");
  const result = Bun.spawnSync([process.execPath, "cli.ts", "db", "status"], {
    env: { ...process.env, DATABASE_URL: "" },
  });
  expect(result.exitCode).toBe(1);
  expect(result.stderr.toString()).toContain("DATABASE_URL is missing");
});

test("startup reports use validated storage tiers while preserving feature diagnostics", () => {
  const staged = {
    NODE_ENV: "production",
    ENVIRONMENT: "staging",
    APP_VERSION: "0.6.0",
    APP_ORIGIN: "https://staging.chalmerssangkor.se",
    DATABASE_URL: "postgres://localhost/site",
    COOKIE_SECRET: "c".repeat(32),
    S3_ENDPOINT: "https://staging-s3.chalmerssangkor.se",
    S3_REGION: "garage",
    S3_BUCKET: "chalmers-sangkor",
    S3_ACCESS_KEY_ID: "id",
    S3_SECRET_ACCESS_KEY: "private",
  };
  const runtime = websiteRuntime(staged);
  expect(startupReport(staged, runtime)).toContain("✓ Image storage");
  expect(() =>
    startupReport(
      { ...staged, S3_ENDPOINT: "https://s3.chalmerssangkor.se" },
      runtime,
    ),
  ).toThrow("S3_ENDPOINT");
  expect(() =>
    startupReport({ ...staged, S3_BUCKET: "bookie" }, runtime),
  ).toThrow("S3_BUCKET");
  const testImage = {
    ...staged,
    ENVIRONMENT: "test",
    APP_ORIGIN: "http://127.0.0.1:3030",
    CHOIR_DISPOSABLE_RUNTIME: "true",
    CHOIR_DISPOSABLE_DATABASE: "true",
    S3_ENDPOINT: "http://127.0.0.1:3900",
    S3_BUCKET: "chalmers-sangkor-local",
  };
  const fixture = websiteRuntime(testImage);
  expect(startupReport(testImage, fixture)).toContain("✓ Image storage");
  expect(() =>
    startupReport(
      { ...testImage, S3_ENDPOINT: "http://unrelated:3900" },
      fixture,
    ),
  ).toThrow("S3_ENDPOINT");
});
