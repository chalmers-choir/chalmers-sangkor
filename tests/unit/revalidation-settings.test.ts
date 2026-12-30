import { expect, mock, test } from "bun:test";

mock.module("server-only", () => ({}));
const { revalidationSettings } =
  await import("@/features/concerts/revalidation-settings");

test("deployed revalidation binds the same-tier canonical issuer without requiring login credentials", () => {
  for (const [environment, host, hub] of [
    ["production", "chalmerssangkor.se", "portal.chalmerssangkor.se"],
    [
      "staging",
      "staging.chalmerssangkor.se",
      "staging-portal.chalmerssangkor.se",
    ],
    ["development", "dev.chalmerssangkor.se", "dev-portal.chalmerssangkor.se"],
  ]) {
    const env = {
      NODE_ENV: "production",
      ENVIRONMENT: environment,
      APP_VERSION: "1.0.0",
      APP_ORIGIN: `https://${host}`,
      REVALIDATION_TOKEN_ISSUER: `https://${hub}/api/auth`,
    };
    expect(revalidationSettings(env)).toEqual({
      issuer: env.REVALIDATION_TOKEN_ISSUER,
      audience: env.APP_ORIGIN,
    });
    for (const issuer of [
      "",
      "https://unrelated.example/api/auth",
      "http://127.0.0.1:3300/api/auth",
      env.REVALIDATION_TOKEN_ISSUER + "/",
      env.REVALIDATION_TOKEN_ISSUER + "?anything",
      environment === "production"
        ? "https://staging-portal.chalmerssangkor.se/api/auth"
        : "https://portal.chalmerssangkor.se/api/auth",
    ])
      expect(
        revalidationSettings({ ...env, REVALIDATION_TOKEN_ISSUER: issuer }),
      ).toBeNull();
  }
});

test("loopback HTTP is test-only, and a production-image fixture also requires disposable loopback database", () => {
  const env = {
    NODE_ENV: "test",
    ENVIRONMENT: "test",
    APP_ORIGIN: "http://127.0.0.1:3012",
    REVALIDATION_TOKEN_ISSUER: "http://127.0.0.1:3300/api/auth",
  };
  expect(revalidationSettings(env)).toEqual({
    issuer: env.REVALIDATION_TOKEN_ISSUER,
    audience: env.APP_ORIGIN,
    loopback: "local",
  });
  const fixture = {
    ...env,
    NODE_ENV: "production",
    CHOIR_DISPOSABLE_RUNTIME: "true",
    CHOIR_DISPOSABLE_DATABASE: "true",
    DATABASE_URL: "postgres://127.0.0.1/disposable",
  };
  expect(revalidationSettings(fixture)).toMatchObject({
    loopback: "disposable",
  });
  expect(
    revalidationSettings({ ...fixture, CHOIR_DISPOSABLE_DATABASE: "" }),
  ).toBeNull();
  expect(
    revalidationSettings({
      ...fixture,
      DATABASE_URL: "postgres://remote.example/public",
    }),
  ).toBeNull();
  expect(
    revalidationSettings({
      ...env,
      REVALIDATION_TOKEN_ISSUER: "https://portal.chalmerssangkor.se/api/auth",
    }),
  ).toBeNull();
});
