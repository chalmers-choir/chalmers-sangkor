import { expect, test } from "bun:test";
import { authCookies } from "../../src/lib/auth/cookie-settings";

const env = {
  APP_ORIGIN: "https://site.example",
  COOKIE_SECRET: "a".repeat(48),
  OIDC_CLIENT_SECRET: "b".repeat(48),
};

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
  const string = (value: unknown): value is string => typeof value === "string";
  expect(changedClient.open("login", signed, string)?.data).toBe("data");
  expect(cookies.open("session", signed, string)).toBeUndefined();
  expect(
    authCookies({ ...env, COOKIE_SECRET: "d".repeat(48) }).open(
      "login",
      signed,
      string,
    ),
  ).toBeUndefined();
  expect(
    authCookies({ ...env, APP_ORIGIN: "http://127.0.0.1:3001" }).name(
      "session",
    ),
  ).toBe("chalmers-sangkor_session");
});

test("emergency cookie configuration fails closed without a separate secret", () => {
  expect(() => authCookies({ APP_ORIGIN: env.APP_ORIGIN })).toThrow(
    "COOKIE_SECRET",
  );
  expect(() =>
    authCookies({ ...env, COOKIE_SECRET: env.OIDC_CLIENT_SECRET }),
  ).toThrow("COOKIE_SECRET");
  expect(() =>
    authCookies({ ...env, APP_ORIGIN: "http://site.example" }),
  ).toThrow();
  expect(
    authCookies({
      APP_ORIGIN: env.APP_ORIGIN,
      COOKIE_SECRET: env.COOKIE_SECRET,
    }).name("session"),
  ).toBe("__Host-chalmers-sangkor_session");
});
