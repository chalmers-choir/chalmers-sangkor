import { createAuthCookies } from "@chalmers-choir/auth";
import { isSessionToken, sessionLifetimeMs } from "./credentials";

export function authCookies(
  env: Record<string, string | undefined> = process.env,
) {
  const origin = env.APP_ORIGIN ? URL.parse(env.APP_ORIGIN) : null;
  const secret = env.COOKIE_SECRET;
  if (!origin || origin.href !== origin.origin + "/")
    throw new Error("Configure APP_ORIGIN.");
  if (!secret || secret.length < 32 || secret === env.OIDC_CLIENT_SECRET)
    throw new Error(
      "Configure a separate COOKIE_SECRET of at least 32 characters.",
    );
  return createAuthCookies({
    origin,
    cookieSecret: secret,
    repository: "chalmers-sangkor",
  });
}

/** Keep the website's eight-hour limit until Hub revocation has been verified. */
export function sessionCookie(token: string, expiresAt: Date) {
  const cookies = authCookies();
  const issuedAt = expiresAt.getTime() - sessionLifetimeMs;
  const remaining = Math.floor((expiresAt.getTime() - Date.now()) / 1000);
  if (remaining <= 0 || remaining > sessionLifetimeMs / 1000)
    throw new Error("Invalid session expiry.");
  return cookies
    .set("session", cookies.seal("session", token, issuedAt), issuedAt)
    .replace(/Max-Age=\d+/, "Max-Age=" + remaining);
}

export function presentedSessionToken(headers: Headers) {
  const cookies = authCookies();
  const value = cookies.read("session", headers.get("cookie"));
  const session = cookies.open("session", value, isSessionToken);
  return session && Date.now() - session.issuedAt < sessionLifetimeMs
    ? session.data
    : null;
}
