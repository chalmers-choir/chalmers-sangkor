import { websiteAuth } from "./application-auth";
import { isSessionToken } from "./credentials";

export function authCookies(
  env: Record<string, string | undefined> = process.env,
) {
  return websiteAuth(env).cookies;
}

export function sessionCookie(token: string, expiresAt: Date) {
  const cookies = authCookies();
  const issuedAt = expiresAt.getTime() - cookies.sessionLifetimeMs;
  return cookies.set(
    "session",
    cookies.seal("session", token, issuedAt),
    issuedAt,
  );
}

export function presentedSessionToken(headers: Headers) {
  const cookies = authCookies();
  const value = cookies.read("session", headers.get("cookie"));
  return cookies.open("session", value, isSessionToken)?.data ?? null;
}
