import "server-only";
import {
  authorizationCodeGrant,
  buildAuthorizationUrl,
  calculatePKCECodeChallenge,
  ClientSecretBasic,
  discovery,
  allowInsecureRequests,
  fetchUserInfo,
  randomNonce,
  randomPKCECodeVerifier,
  randomState,
  ResponseBodyError,
  tokenRevocation,
  type Configuration,
} from "openid-client";
import { EncryptJWT, jwtDecrypt } from "jose";
import { createHash } from "node:crypto";
import { redirect } from "next/navigation";

const COOKIE_PREFIX =
  process.env.NODE_ENV === "production" ? "__Host-csk" : "csk";
const SESSION_COOKIE = `${COOKIE_PREFIX}-website-session`;
const TRANSACTION_COOKIE = `${COOKIE_PREFIX}-website-login`;
const SESSION_MAX_AGE = 8 * 60 * 60;
const TRANSACTION_MAX_AGE = 10 * 60;
const PERMISSION_MAX_AGE = 300;
const AUTHORIZATION_CLAIM = "https://chalmerssangkor.se/claims/authorization";
const PERMISSIONS = [
  "website.access",
  "front-page.manage",
  "banner.manage",
  "choir.manage",
  "concert.manage",
  "recruitment.manage",
  "contacts.manage",
  "faq.manage",
  "media.upload",
  "media.manage",
] as const;
const LOOPBACK_HOSTS = new Set(["localhost", "127.0.0.1", "[::1]"]);
export type WebsitePermission = (typeof PERMISSIONS)[number];
export type WebsiteActor = {
  issuer: string;
  subject: string;
  permissions: WebsitePermission[];
  sessionExpiresAt: number;
  permissionCheckedAt: number;
};
type WebsiteSession = WebsiteActor & {
  createdAt: number;
  accessToken: string;
  accessTokenExpiresAt: number;
};
type LoginTransaction = {
  state: string;
  nonce: string;
  codeVerifier: string;
  returnTo: string;
  createdAt: number;
};

let provider: Promise<Configuration> | undefined;

function requiredEnvironment() {
  const {
    OIDC_ISSUER,
    OIDC_CLIENT_ID,
    OIDC_CLIENT_SECRET,
    OIDC_REDIRECT_URI,
    WEBSITE_SESSION_SECRET,
    WEBSITE_URL,
  } = process.env;
  if (
    !OIDC_ISSUER ||
    !OIDC_CLIENT_ID ||
    !OIDC_CLIENT_SECRET ||
    !WEBSITE_SESSION_SECRET ||
    WEBSITE_SESSION_SECRET.length < 32 ||
    !OIDC_REDIRECT_URI ||
    !WEBSITE_URL
  )
    throw new Error(
      "Configure OIDC_ISSUER, OIDC_CLIENT_ID, OIDC_CLIENT_SECRET, OIDC_REDIRECT_URI, WEBSITE_SESSION_SECRET (32+ characters), and WEBSITE_URL.",
    );
  const appUrl = new URL(WEBSITE_URL);
  if (
    appUrl.pathname !== "/" ||
    appUrl.search ||
    appUrl.hash ||
    appUrl.username ||
    appUrl.password
  )
    throw new Error("WEBSITE_URL must be an origin without a path.");
  const issuer = OIDC_ISSUER;
  const issuerUrl = new URL(issuer);
  const isolatedLoopback =
    process.env.CHOIR_DISPOSABLE_DATABASE === "true" &&
    LOOPBACK_HOSTS.has(issuerUrl.hostname);
  const isolatedWebsiteLoopback =
    process.env.CHOIR_DISPOSABLE_DATABASE === "true" &&
    LOOPBACK_HOSTS.has(appUrl.hostname);
  if (
    process.env.NODE_ENV === "production" &&
    appUrl.protocol !== "https:" &&
    !isolatedWebsiteLoopback
  )
    throw new Error("WEBSITE_URL must use HTTPS in production.");
  if (
    issuerUrl.username ||
    issuerUrl.password ||
    issuerUrl.search ||
    issuerUrl.hash
  )
    throw new Error("OIDC_ISSUER must be a clean issuer URL.");
  if (
    issuerUrl.protocol !== "https:" &&
    process.env.NODE_ENV !== "development" &&
    !isolatedLoopback
  )
    throw new Error("OIDC_ISSUER must use HTTPS outside local development.");
  const callbackUrl = new URL("/api/auth/callback/", appUrl.origin);
  if (OIDC_REDIRECT_URI !== callbackUrl.href)
    throw new Error(
      "OIDC_REDIRECT_URI must be the exact website callback URL ending in /api/auth/callback/.",
    );
  return {
    issuer,
    clientId: OIDC_CLIENT_ID,
    clientSecret: OIDC_CLIENT_SECRET,
    secret: WEBSITE_SESSION_SECRET,
    appOrigin: appUrl.origin,
    callbackUrl,
    allowInsecureLocalEndpoints: isolatedLoopback && isolatedWebsiteLoopback,
  };
}

function oidc(): Promise<Configuration> {
  if (provider) return provider;
  const attempt = (async () => {
    const env = requiredEnvironment();
    const options = env.allowInsecureLocalEndpoints
      ? { execute: [allowInsecureRequests] }
      : undefined;
    const config = await discovery(
      new URL(env.issuer),
      env.clientId,
      env.clientSecret,
      ClientSecretBasic(env.clientSecret),
      options,
    );
    const metadata = config.serverMetadata();
    if (metadata.issuer !== env.issuer)
      throw new Error("The discovered OIDC issuer does not match OIDC_ISSUER.");
    if (env.allowInsecureLocalEndpoints) {
      const insecureEndpoints = Object.entries(metadata).filter(
        ([name, value]) =>
          (name.endsWith("_endpoint") || name === "jwks_uri") &&
          typeof value === "string" &&
          new URL(value).protocol === "http:" &&
          !LOOPBACK_HOSTS.has(new URL(value).hostname),
      );
      if (insecureEndpoints.length > 0)
        throw new Error(
          "Local OIDC endpoints must use HTTPS or loopback HTTP.",
        );
    }
    return config;
  })();
  provider = attempt.catch((error) => {
    provider = undefined;
    throw error;
  });
  return provider;
}

function encryptionKey() {
  const { secret } = requiredEnvironment();
  return createHash("sha256")
    .update("chalmers-sangkor/website-session/v1\0")
    .update(secret)
    .digest();
}

async function seal(payload: object, purpose: string, maxAge: number) {
  const now = Math.floor(Date.now() / 1000);
  return new EncryptJWT(payload as Record<string, unknown>)
    .setProtectedHeader({ alg: "dir", enc: "A256GCM", typ: "JWT" })
    .setIssuer("chalmers-sangkor-website")
    .setAudience(purpose)
    .setIssuedAt(now)
    .setExpirationTime(now + maxAge)
    .encrypt(encryptionKey());
}

async function unseal<T>(token: string, purpose: string): Promise<T | null> {
  try {
    const { payload } = await jwtDecrypt(token, encryptionKey(), {
      issuer: "chalmers-sangkor-website",
      audience: purpose,
      clockTolerance: 0,
    });
    return payload as T;
  } catch {
    return null;
  }
}

async function withTimeout<T>(promise: Promise<T>, milliseconds: number) {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([
      promise,
      new Promise<never>((_, reject) => {
        timer = setTimeout(
          () => reject(new Error("Request timed out.")),
          milliseconds,
        );
      }),
    ]);
  } finally {
    if (timer) clearTimeout(timer);
  }
}

function cookieValue(headers: Headers, name: string) {
  for (const part of (headers.get("cookie") ?? "").split(";")) {
    const separator = part.indexOf("=");
    if (separator < 0 || part.slice(0, separator).trim() !== name) continue;
    try {
      return decodeURIComponent(part.slice(separator + 1).trim());
    } catch {
      return null;
    }
  }
  return null;
}

function cookieAttributes(maxAge: number) {
  const secure = process.env.NODE_ENV === "production" ? "; Secure" : "";
  return `Path=/; Max-Age=${maxAge}; HttpOnly; SameSite=Lax${secure}`;
}

export function clearWebsiteCookies(headers = new Headers()) {
  const secure = process.env.NODE_ENV === "production" ? "; Secure" : "";
  headers.append(
    "Set-Cookie",
    `${SESSION_COOKIE}=; Path=/; Max-Age=0; HttpOnly; SameSite=Lax${secure}`,
  );
  headers.append(
    "Set-Cookie",
    `${TRANSACTION_COOKIE}=; Path=/; Max-Age=0; HttpOnly; SameSite=Lax${secure}`,
  );
  return headers;
}

function safeReturnTo(value: string | null, origin: string) {
  if (
    !value ||
    !value.startsWith("/") ||
    value.startsWith("//") ||
    value.includes("\\")
  )
    return "/admin/";
  try {
    const url = new URL(value, origin);
    if (url.origin !== origin) return "/admin/";
    return `${url.pathname}${url.search}${url.hash}`;
  } catch {
    return "/admin/";
  }
}

export async function startHubLogin(request: Request) {
  const env = requiredEnvironment();
  const state = randomState();
  const nonce = randomNonce();
  const codeVerifier = randomPKCECodeVerifier();
  const codeChallenge = await calculatePKCECodeChallenge(codeVerifier);
  const returnTo = safeReturnTo(
    new URL(request.url).searchParams.get("returnTo"),
    env.appOrigin,
  );
  const transaction: LoginTransaction = {
    state,
    nonce,
    codeVerifier,
    returnTo,
    createdAt: Date.now(),
  };
  const config = await oidc();
  const destination = buildAuthorizationUrl(config, {
    redirect_uri: env.callbackUrl.href,
    response_type: "code",
    scope: "openid profile csk:website",
    code_challenge: codeChallenge,
    code_challenge_method: "S256",
    state,
    nonce,
  });
  const cookie = await seal(transaction, "login", TRANSACTION_MAX_AGE);
  return new Response(null, {
    status: 303,
    headers: {
      Location: destination.href,
      "Cache-Control": "private, no-store, max-age=0",
      "Set-Cookie": `${TRANSACTION_COOKIE}=${encodeURIComponent(cookie)}; ${cookieAttributes(TRANSACTION_MAX_AGE)}`,
    },
  });
}

function parsePermissions(value: unknown, subject: string, startedAt: number) {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  const claim = value as Record<string, unknown>;
  if (
    claim.version !== 1 ||
    claim.application !== "chalmerssangkor.se" ||
    !Number.isInteger(claim.checked_at) ||
    !Array.isArray(claim.permissions)
  )
    return null;
  const checkedAt = (claim.checked_at as number) * 1000;
  if (checkedAt <= 0 || checkedAt > startedAt + 30_000) return null;
  const known = new Set<string>(PERMISSIONS);
  if (claim.permissions.some((permission) => typeof permission !== "string"))
    return null;
  const permissions = [...new Set(claim.permissions as string[])].filter(
    (permission) => known.has(permission),
  ) as WebsitePermission[];
  return { subject, permissions, checkedAt: Math.min(startedAt, checkedAt) };
}

async function freshAuthorization(
  config: Configuration,
  accessToken: string,
  subject: string,
  startedAt: number,
) {
  const info = await fetchUserInfo(config, accessToken, subject);
  if (info.sub !== subject) return null;
  return parsePermissions(info[AUTHORIZATION_CLAIM], subject, startedAt);
}

export async function finishHubLogin(request: Request) {
  const env = requiredEnvironment();
  const url = new URL(request.url);
  const transactionToken = cookieValue(request.headers, TRANSACTION_COOKIE);
  const transaction = transactionToken
    ? await unseal<LoginTransaction>(transactionToken, "login")
    : null;
  if (
    !transaction ||
    Date.now() - transaction.createdAt > TRANSACTION_MAX_AGE * 1000 ||
    !url.searchParams.get("state") ||
    url.searchParams.get("state") !== transaction.state ||
    url.searchParams.has("error")
  )
    return loginFailure("login");

  const config = await oidc();
  const startedAt = Date.now();
  const callbackUrl = new URL(env.callbackUrl);
  callbackUrl.search = url.search;
  let tokens: Awaited<ReturnType<typeof authorizationCodeGrant>>;
  try {
    tokens = await authorizationCodeGrant(config, callbackUrl, {
      pkceCodeVerifier: transaction.codeVerifier,
      expectedState: transaction.state,
      expectedNonce: transaction.nonce,
    });
  } catch (error) {
    console.warn(
      "CSK Hub token exchange failed:",
      error instanceof ResponseBodyError
        ? (error.error_description ?? error.error)
        : error instanceof Error
          ? error.name
          : "UnknownError",
    );
    return loginFailure("login");
  }
  if (
    typeof tokens.access_token !== "string" ||
    typeof tokens.expires_in !== "number" ||
    !Number.isFinite(tokens.expires_in) ||
    tokens.expires_in <= 0
  )
    return loginFailure("login");

  let claims: Record<string, unknown>;
  try {
    const verifiedClaims = tokens.claims();
    if (!verifiedClaims) return loginFailure("login");
    claims = verifiedClaims as Record<string, unknown>;
  } catch {
    return loginFailure("login");
  }
  if (typeof claims.sub !== "string" || claims.iss !== env.issuer)
    return loginFailure("login");
  let authorization: Awaited<ReturnType<typeof freshAuthorization>>;
  try {
    authorization = await freshAuthorization(
      config,
      tokens.access_token,
      claims.sub,
      startedAt,
    );
  } catch (error) {
    if (
      error instanceof ResponseBodyError &&
      (error.status === 401 ||
        error.status === 403 ||
        error.error === "invalid_token")
    )
      return loginFailure("login");
    return loginFailure("unavailable");
  }
  if (!authorization || authorization.permissions.length === 0)
    return loginFailure("denied");
  if (startedAt - authorization.checkedAt >= PERMISSION_MAX_AGE * 1000)
    return loginFailure("unavailable");

  const createdAt = Date.now();
  const session: WebsiteSession = {
    issuer: env.issuer,
    subject: claims.sub,
    permissions: authorization.permissions,
    sessionExpiresAt: createdAt + SESSION_MAX_AGE * 1000,
    permissionCheckedAt: authorization.checkedAt,
    createdAt,
    accessToken: tokens.access_token,
    accessTokenExpiresAt: startedAt + tokens.expires_in * 1000,
  };
  const sealed = await seal(session, "session", SESSION_MAX_AGE);
  if (sealed.length > 3500) return loginFailure("login");
  const responseHeaders = new Headers({
    Location: new URL(transaction.returnTo, env.appOrigin).href,
    "Cache-Control": "private, no-store, max-age=0",
  });
  responseHeaders.append(
    "Set-Cookie",
    `${SESSION_COOKIE}=${encodeURIComponent(sealed)}; ${cookieAttributes(SESSION_MAX_AGE)}`,
  );
  responseHeaders.append(
    "Set-Cookie",
    `${TRANSACTION_COOKIE}=; Path=/; Max-Age=0; HttpOnly; SameSite=Lax${process.env.NODE_ENV === "production" ? "; Secure" : ""}`,
  );
  return new Response(null, {
    status: 303,
    headers: responseHeaders,
  });
}

function loginFailure(reason: "login" | "denied" | "unavailable") {
  const url = new URL("/admin/login/", requiredEnvironment().appOrigin);
  url.searchParams.set("error", reason);
  const headers = clearWebsiteCookies(
    new Headers({
      Location: url.href,
      "Cache-Control": "private, no-store, max-age=0",
    }),
  );
  return new Response(null, { status: 303, headers });
}

async function currentSession(headers: Headers) {
  const raw = cookieValue(headers, SESSION_COOKIE);
  if (!raw) throw new AdminAccessError(401);
  const session = await unseal<WebsiteSession>(raw, "session");
  if (!session) throw new AdminAccessError(401);
  const now = Date.now();
  if (
    session.issuer !== requiredEnvironment().issuer ||
    !session.subject ||
    session.createdAt > now ||
    session.sessionExpiresAt <= now ||
    session.sessionExpiresAt - session.createdAt > SESSION_MAX_AGE * 1000 ||
    session.accessTokenExpiresAt <= now
  )
    throw new AdminAccessError(401);

  if (now - session.permissionCheckedAt < PERMISSION_MAX_AGE * 1000)
    return { session, cookie: undefined as string | undefined };

  const startedAt = Date.now();
  let authorization: Awaited<ReturnType<typeof freshAuthorization>>;
  try {
    authorization = await freshAuthorization(
      await oidc(),
      session.accessToken,
      session.subject,
      startedAt,
    );
  } catch (error) {
    if (
      error instanceof ResponseBodyError &&
      (error.status === 401 ||
        error.status === 403 ||
        error.error === "invalid_token")
    )
      throw new AdminAccessError(401);
    throw new AdminAccessError(503);
  }
  if (!authorization) throw new AdminAccessError(401);
  if (startedAt - authorization.checkedAt >= PERMISSION_MAX_AGE * 1000)
    throw new AdminAccessError(503);
  const renewed: WebsiteSession = {
    ...session,
    permissions: authorization.permissions,
    permissionCheckedAt: authorization.checkedAt,
  };
  const cookie = await seal(
    renewed,
    "session",
    Math.ceil((session.sessionExpiresAt - now) / 1000),
  );
  return { session: renewed, cookie };
}

export async function authorizeWebsiteRequest(
  headers: Headers,
  permission: WebsitePermission,
) {
  const { session, cookie } = await currentSession(headers);
  if (!session.permissions.includes(permission))
    throw new AdminAccessError(403);
  return {
    actor: {
      issuer: session.issuer,
      subject: session.subject,
      permissions: session.permissions,
      sessionExpiresAt: session.sessionExpiresAt,
      permissionCheckedAt: session.permissionCheckedAt,
    } satisfies WebsiteActor,
    cookie,
    cookieMaxAge: Math.max(
      0,
      Math.ceil((session.sessionExpiresAt - Date.now()) / 1000),
    ),
  };
}

export async function refreshWebsiteSession(headers: Headers) {
  const { session, cookie } = await currentSession(headers);
  return {
    actor: {
      issuer: session.issuer,
      subject: session.subject,
      permissions: session.permissions,
      sessionExpiresAt: session.sessionExpiresAt,
      permissionCheckedAt: session.permissionCheckedAt,
    } satisfies WebsiteActor,
    cookie,
    cookieMaxAge: Math.max(
      0,
      Math.ceil((session.sessionExpiresAt - Date.now()) / 1000),
    ),
  };
}

export async function requireWebsitePermission(
  headers: Headers,
  permission: WebsitePermission,
) {
  return (await authorizeWebsiteRequest(headers, permission)).actor;
}

export class AdminAccessError extends Error {
  constructor(public status: 401 | 403 | 503) {
    super(
      status === 401
        ? "Sign in with CSK Hub to continue."
        : status === 403
          ? "Your CSK Hub account does not have permission for this operation."
          : "CSK Hub is temporarily unavailable. Try again shortly.",
    );
  }
}

export function redirectForAdminAccess(error: unknown): never {
  if (!(error instanceof AdminAccessError)) throw error;
  const reason =
    error.status === 403
      ? "denied"
      : error.status === 503
        ? "unavailable"
        : "login";
  redirect(`/admin/login/?error=${reason}`);
}

export async function revokeWebsiteToken(headers: Headers) {
  const raw = cookieValue(headers, SESSION_COOKIE);
  const session = raw ? await unseal<WebsiteSession>(raw, "session") : null;
  if (!session || session.accessTokenExpiresAt <= Date.now() || !provider)
    return;
  try {
    const config = await withTimeout(provider, 1000);
    await withTimeout(
      tokenRevocation(config, session.accessToken, {
        token_type_hint: "access_token",
      }),
      1000,
    );
  } catch {
    // Local logout always succeeds; token revocation is best effort.
  }
}

export const websiteAuthCookieNames = {
  session: SESSION_COOKIE,
  transaction: TRANSACTION_COOKIE,
};
