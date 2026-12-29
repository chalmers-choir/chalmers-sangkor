import { expect, test } from "bun:test";
import { createAuthCookies } from "@chalmers-choir/auth";

import { websiteAuth } from "../../src/lib/auth/application-auth";
import { authCookies } from "../../src/lib/auth/cookie-settings";
import { websiteRuntime } from "../../src/lib/runtime-settings";

const env = {
  ENVIRONMENT: "production",
  NODE_ENV: "production",
  APP_ORIGIN: "https://chalmerssangkor.se",
  COOKIE_SECRET: "a".repeat(48),
  OIDC_ISSUER: "https://portal.chalmerssangkor.se/api/auth",
  OIDC_CLIENT_ID: "website",
  OIDC_CLIENT_SECRET: "b".repeat(48),
};

const string = (value: unknown): value is string => typeof value === "string";

test("website cookie names, scope and signing are independent of OIDC client secret", () => {
  const cookies = authCookies(env);
  const signed = cookies.seal("login", "data");
  expect(cookies.set("login", signed)).toContain(
    "__Host-chalmers-sangkor_login=",
  );
  expect(cookies.set("login", signed)).toContain(
    "Path=/; HttpOnly; SameSite=Lax; Secure",
  );
  const changedClient = authCookies({
    ...env,
    OIDC_CLIENT_SECRET: "c".repeat(48),
  });
  expect(changedClient.open("login", signed, string)?.data).toBe("data");
  expect(cookies.open("session", signed, string)).toBeUndefined();
  expect(
    authCookies({ ...env, COOKIE_SECRET: "d".repeat(48) }).open(
      "login",
      signed,
      string,
    ),
  ).toBeUndefined();
});

test("website uses the same eight-hour expiry for existing and new signed sessions", () => {
  const cookies = authCookies(env);
  expect(cookies.sessionLifetimeMs).toBe(8 * 60 * 60 * 1000);
  const set = cookies.set("session", cookies.seal("session", "data"));
  expect(Number(/Max-Age=(\d+)/.exec(set)![1])).toBeGreaterThanOrEqual(28799);
  expect(Number(/Max-Age=(\d+)/.exec(set)![1])).toBeLessThanOrEqual(28800);
  // Older clients used a shared 12-hour cookie primitive with a website-specific cap.
  const old = createAuthCookies({
    origin: new URL(env.APP_ORIGIN),
    repository: "chalmers-sangkor",
    cookieSecret: env.COOKIE_SECRET,
  });
  const issuedAt = Date.now() - 8 * 60 * 60 * 1000 - 1000;
  expect(
    cookies.open("session", old.seal("session", "expired", issuedAt), string),
  ).toBeUndefined();
  expect(
    cookies.open("session", old.seal("session", "existing"), string)?.data,
  ).toBe("existing");
});

test("emergency cookies are required even if all Hub credentials are absent", () => {
  const emergency = {
    ...env,
    OIDC_ISSUER: undefined,
    OIDC_CLIENT_ID: undefined,
    OIDC_CLIENT_SECRET: undefined,
  };
  const auth = websiteAuth(emergency);
  expect(auth.config).toBeUndefined();
  expect(auth.status).toContain("disabled");
  expect(auth.cookies.name("session")).toBe("__Host-chalmers-sangkor_session");
  expect(() => websiteAuth({ ...emergency, COOKIE_SECRET: "" })).toThrow(
    "COOKIE_SECRET",
  );
  expect(() =>
    websiteAuth({ ...env, COOKIE_SECRET: env.OIDC_CLIENT_SECRET }),
  ).toThrow("COOKIE_SECRET");
  expect(() => websiteAuth({ ...env, OIDC_CLIENT_ID: "" })).toThrow(
    "OIDC_CLIENT_ID",
  );
  expect(() =>
    websiteAuth({
      ...env,
      OIDC_ISSUER: "https://staging-portal.chalmerssangkor.se/api/auth",
    }),
  ).toThrow("OIDC_ISSUER");
  expect(() =>
    websiteAuth({ ...emergency, APP_ORIGIN: "https://site.example" }),
  ).toThrow("APP_ORIGIN");
});

test("only an explicitly disposable local production image may use a loopback origin", () => {
  const local = {
    ...env,
    ENVIRONMENT: "test",
    APP_ORIGIN: "http://127.0.0.1:3001",
    OIDC_ISSUER: "https://hub.example.test/api/auth",
    DATABASE_URL: "postgres://127.0.0.1/test",
    CHOIR_DISPOSABLE_DATABASE: "true",
  };
  expect(websiteAuth(local).local).toBe(true);
  expect(authCookies(local).name("session")).toBe("chalmers-sangkor_session");
  expect(() =>
    websiteAuth({ ...local, CHOIR_DISPOSABLE_DATABASE: "" }),
  ).toThrow();
  expect(() =>
    websiteAuth({ ...local, DATABASE_URL: "postgres://remote.example/test" }),
  ).toThrow();
  expect(() => websiteAuth({ ...local, ENVIRONMENT: "production" })).toThrow();
  expect(
    websiteAuth({
      ...local,
      NODE_ENV: "development",
      ENVIRONMENT: "development",
      CHOIR_DISPOSABLE_DATABASE: "",
    }).local,
  ).toBe(true);
});

test("validated website runtime keeps emergency cookies and hosted DEV issuer binding", () => {
  const production = { ...env, APP_VERSION: "0.6.0" };
  const runtime = websiteRuntime(production);
  const emergency = {
    ...production,
    OIDC_ISSUER: undefined,
    OIDC_CLIENT_ID: undefined,
    OIDC_CLIENT_SECRET: undefined,
  };
  const auth = websiteAuth(emergency, runtime);
  expect(auth.config).toBeUndefined();
  expect(auth.origin.origin).toBe("https://chalmerssangkor.se");
  expect(auth.cookies.name("session")).toBe("__Host-chalmers-sangkor_session");
  expect(auth.sessionLifetimeMs).toBe(8 * 60 * 60 * 1000);
  expect(() =>
    websiteAuth({ ...emergency, COOKIE_SECRET: "" }, runtime),
  ).toThrow("COOKIE_SECRET");
  const dev = {
    ...production,
    ENVIRONMENT: "development",
    APP_ORIGIN: "https://dev.chalmerssangkor.se",
    OIDC_ISSUER: "https://dev-portal.chalmerssangkor.se/api/auth",
    CHOIR_DISPOSABLE_RUNTIME: "true",
    CHOIR_DISPOSABLE_DATABASE: "true",
    DATABASE_URL: "postgres://127.0.0.1/fixture",
  };
  const deployed = websiteRuntime(dev);
  expect(deployed.mode).toBe("deployed");
  expect(websiteAuth(dev, deployed).local).toBe(false);
  expect(() =>
    websiteAuth({ ...dev, OIDC_ISSUER: env.OIDC_ISSUER }, deployed),
  ).toThrow("OIDC_ISSUER");
});

test("validated production-image fixture still needs the disposable local database safeguard", () => {
  const fixture = {
    ...env,
    APP_VERSION: "dev",
    APP_ORIGIN: "http://127.0.0.1:3001",
    ENVIRONMENT: "test",
    OIDC_ISSUER: "https://hub.example.test/api/auth",
    CHOIR_DISPOSABLE_RUNTIME: "true",
    CHOIR_DISPOSABLE_DATABASE: "true",
    DATABASE_URL: "postgres://127.0.0.1/test",
  };
  const runtime = websiteRuntime(fixture);
  expect(runtime.mode).toBe("test");
  expect(websiteAuth(fixture, runtime).local).toBe(true);
  expect(websiteAuth(fixture, runtime).cookies.name("session")).toBe(
    "chalmers-sangkor_session",
  );
  expect(() =>
    websiteAuth({ ...fixture, CHOIR_DISPOSABLE_DATABASE: "" }, runtime),
  ).toThrow("Local auth");
  expect(() =>
    websiteAuth(
      { ...fixture, DATABASE_URL: "postgres://remote.example/test" },
      runtime,
    ),
  ).toThrow("Local auth");
  expect(() =>
    websiteRuntime({ ...fixture, CHOIR_DISPOSABLE_RUNTIME: "" }),
  ).toThrow("ENVIRONMENT");
});
