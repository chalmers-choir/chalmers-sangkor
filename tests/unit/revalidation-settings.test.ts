import { expect, test } from "bun:test";

import { createRevalidationVerifier } from "@/features/concerts/revalidation-settings";

test("deployed receivers derive the exact tier and need neither login nor API credentials", () => {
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
      BOOKIE_URL: "https://bookie.chalmerssangkor.se",
    };
    expect(createRevalidationVerifier(env)).toBeFunction();
    expect(
      createRevalidationVerifier({ ...env, BOOKIE_URL: "" }),
    ).toBeUndefined();
    for (const issuer of [
      "https://unrelated.example/api/auth",
      "http://127.0.0.1:3300/api/auth",
      `https://${hub}/api/auth/`,
      `https://${hub}/api/auth?anything`,
      environment === "production"
        ? "https://staging-portal.chalmerssangkor.se/api/auth"
        : "https://portal.chalmerssangkor.se/api/auth",
    ])
      expect(
        createRevalidationVerifier({ ...env, HUB_ISSUER: issuer }),
      ).toBeUndefined();

    // A fixture-only override cannot affect deployed tier binding.
    expect(
      createRevalidationVerifier({
        ...env,
        HUB_ISSUER: `https://${hub}/api/auth`,
        CHOIR_TEST_REVALIDATION_ISSUER: "http://127.0.0.1:3300/api/auth",
      }),
    ).toBeFunction();
  }
});

test("local API requires explicit loopback issuer, and production fixture must use a disposable database", () => {
  const env = {
    NODE_ENV: "test",
    ENVIRONMENT: "test",
    APP_ORIGIN: "http://127.0.0.1:3012",
    BOOKIE_URL: "http://127.0.0.1:3300",
    HUB_ISSUER: "http://127.0.0.1:3300/api/auth",
  };
  expect(createRevalidationVerifier(env)).toBeFunction();
  expect(
    createRevalidationVerifier({ ...env, HUB_ISSUER: "" }),
  ).toBeUndefined();
  expect(
    createRevalidationVerifier({
      ...env,
      HUB_ISSUER: "https://portal.chalmerssangkor.se/api/auth",
    }),
  ).toBeUndefined();
  const fixture = {
    ...env,
    NODE_ENV: "production",
    CHOIR_DISPOSABLE_RUNTIME: "true",
    CHOIR_DISPOSABLE_DATABASE: "true",
    DATABASE_URL: "postgres://127.0.0.1/disposable",
    HUB_ISSUER: "https://hub.example.test/api/auth",
    CHOIR_TEST_REVALIDATION_ISSUER: env.HUB_ISSUER,
  };
  expect(createRevalidationVerifier(fixture)).toBeFunction();
  for (const invalid of [
    { CHOIR_DISPOSABLE_RUNTIME: "" },
    { CHOIR_DISPOSABLE_DATABASE: "" },
    { DATABASE_URL: "postgres://remote.example/public" },
    { DATABASE_URL: "http://127.0.0.1/not-postgres" },
    { CHOIR_TEST_REVALIDATION_ISSUER: "" },
    {
      CHOIR_TEST_REVALIDATION_ISSUER:
        "https://portal.chalmerssangkor.se/api/auth",
    },
  ])
    expect(
      createRevalidationVerifier({ ...fixture, ...invalid }),
    ).toBeUndefined();
  expect(
    createRevalidationVerifier({
      ...env,
      HUB_ISSUER: "",
      CHOIR_TEST_REVALIDATION_ISSUER: env.HUB_ISSUER,
    }),
  ).toBeUndefined();
});
