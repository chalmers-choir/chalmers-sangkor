import { expect, mock, test } from "bun:test";

mock.module("server-only", () => ({}));

const { websiteRuntime } = await import("@/lib/runtime");

const production = {
  NODE_ENV: "production",
  ENVIRONMENT: "production",
  APP_ORIGIN: "https://chalmerssangkor.se",
  APP_VERSION: "0.6.0",
  PORT: "3000",
};

test("server runtime binds the website apex, staging and hosted DEV", () => {
  for (const [environment, origin] of [
    ["production", "https://chalmerssangkor.se"],
    ["staging", "https://staging.chalmerssangkor.se"],
    ["development", "https://dev.chalmerssangkor.se"],
  ] as const) {
    const runtime = websiteRuntime({
      ...production,
      ENVIRONMENT: environment,
      APP_ORIGIN: origin,
      CHOIR_DISPOSABLE_RUNTIME: "true",
    });
    expect(runtime.mode).toBe("deployed");
    expect(runtime.origin).toBe(origin);
    expect(runtime.reportedEnvironment).toBe(environment);
    expect(runtime.public).toEqual({
      appId: "chalmers-sangkor",
      environment,
      version: "0.6.0",
    });
    expect(runtime.frameworkDevelopment).toBe(false);
  }
});

test("local runs keep their own origin and optional health tier", () => {
  const local = websiteRuntime({ NODE_ENV: "development" });
  expect(local.mode).toBe("local");
  expect(local.origin).toBeUndefined();
  expect(local.reportedEnvironment).toBeUndefined();
  expect(local.version).toBe("dev");
  expect(local.frameworkDevelopment).toBe(true);
  expect(websiteRuntime({ NODE_ENV: "test" }).mode).toBe("test");
});

test("only an explicitly disposable production fixture may use loopback", () => {
  const fixture = {
    ...production,
    ENVIRONMENT: "development",
    APP_ORIGIN: "http://127.0.0.1:3012",
  };
  expect(() => websiteRuntime(fixture)).toThrow("Unexpected APP_ORIGIN");
  const disposable = websiteRuntime({
    ...fixture,
    CHOIR_DISPOSABLE_RUNTIME: "true",
  });
  expect(disposable.mode).toBe("test");
  expect(disposable.frameworkDevelopment).toBe(false);
  expect(disposable.reportedEnvironment).toBe("development");
});

test("rejects invalid deployed settings before startup", () => {
  for (const [override, message] of [
    [{ APP_ORIGIN: "" }, "Missing APP_ORIGIN"],
    [
      { APP_ORIGIN: "https://portal.chalmerssangkor.se" },
      "Unexpected APP_ORIGIN",
    ],
    [{ APP_VERSION: "" }, "Invalid APP_VERSION"],
    [{ ENVIRONMENT: "preview" }, "Invalid ENVIRONMENT"],
    [{ PORT: "65536" }, "Invalid PORT"],
    [{ NODE_ENV: "" }, "Invalid NODE_ENV"],
  ] as const) {
    expect(() => websiteRuntime({ ...production, ...override })).toThrow(
      message,
    );
  }
});

test("pre-start runtime validation accepts a separate optional Service Client", () => {
  function validate(overrides: Record<string, string | undefined> = {}) {
    return Bun.spawnSync(
      [
        process.execPath,
        "--conditions=react-server",
        "scripts/validate-runtime.ts",
      ],
      { env: { ...production, ...overrides } },
    );
  }

  for (const settings of [
    {},
    { API_CLIENT_ID: "", API_CLIENT_SECRET: "" },
    { API_CLIENT_ID: "website-service", API_CLIENT_SECRET: "service-secret" },
  ])
    expect(validate(settings).exitCode).toBe(0);

  for (const [settings, message] of [
    [
      { API_CLIENT_ID: "website-service" },
      "API_CLIENT_ID and API_CLIENT_SECRET must be configured together",
    ],
    [
      {
        API_CLIENT_ID: "website-login",
        API_CLIENT_SECRET: "service-secret",
        OIDC_CLIENT_ID: "website-login",
      },
      "Service Client credentials must be separate",
    ],
    [
      {
        API_CLIENT_ID: "website-service",
        API_CLIENT_SECRET: "login-secret",
        OIDC_CLIENT_SECRET: "login-secret",
      },
      "Service Client credentials must be separate",
    ],
  ] as const) {
    const result = validate(settings);
    expect(result.exitCode).not.toBe(0);
    expect(result.stderr.toString()).toContain(message);
  }
});
