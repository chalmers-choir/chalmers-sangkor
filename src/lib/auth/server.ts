import "server-only";
import { and, eq, gt } from "drizzle-orm";
import { serverDatabase } from "@/db/server";
import {
  adminActor,
  adminSession,
  adminSignInCode,
  websiteAdministrator,
} from "@/db/schema";
import { readAppOrigin } from "@/lib/app-origin";
import { log } from "@/lib/log";
import {
  credentialDigest,
  isSessionToken,
  normalizeSignInCode,
  startSession,
} from "./credentials";
import { hubOidcSettings } from "./hub-oidc-settings";

export class AdminAccessError extends Error {
  constructor(public status: 401 | 403) {
    super(
      status === 401
        ? "Authentication required"
        : "Website permission required",
    );
  }
}

export function siteUrl() {
  const url = readAppOrigin();
  if (!url) throw new Error("Configure APP_ORIGIN.");
  return new URL(url);
}

/** Rejects cross-site form posts and fetches, including login CSRF. */
export function isSameOrigin(request: Request) {
  return request.headers.get("origin") === siteUrl().origin;
}

function cookieName() {
  // __Host- pins the cookie to this origin; browsers only accept it over HTTPS.
  return siteUrl().protocol === "https:"
    ? "__Host-sangkor_admin"
    : "sangkor_admin";
}

export function sessionCookie(token: string, expiresAt: Date) {
  const secure = siteUrl().protocol === "https:" ? "; Secure" : "";
  return `${cookieName()}=${token}; Path=/; Expires=${expiresAt.toUTCString()}; HttpOnly; SameSite=Lax${secure}`;
}

export function clearedSessionCookie() {
  return sessionCookie("", new Date(0));
}

function presentedToken(headers: Headers) {
  const name = cookieName();
  for (const part of (headers.get("cookie") ?? "").split(";")) {
    const at = part.indexOf("=");
    if (at > 0 && part.slice(0, at).trim() === name) {
      const token = part.slice(at + 1).trim();
      return isSessionToken(token) ? token : null;
    }
  }
  return null;
}

/** Call beside every protected read/write, including handlers and server actions. */
export async function requireWebsiteOwner(headers: Headers) {
  const token = presentedToken(headers);
  if (!token) throw new AdminAccessError(401);
  const [session] = await serverDatabase()
    .select({
      actorId: adminActor.id,
      displayName: adminActor.displayName,
      issuer: adminActor.providerIssuer,
      hubAuthorized: adminSession.hubAuthorized,
      permission: websiteAdministrator.permission,
    })
    .from(adminSession)
    .innerJoin(adminActor, eq(adminActor.id, adminSession.actorId))
    .leftJoin(
      websiteAdministrator,
      eq(websiteAdministrator.actorId, adminActor.id),
    )
    .where(
      and(
        eq(adminSession.tokenDigest, credentialDigest(token)),
        gt(adminSession.expiresAt, new Date()),
      ),
    );
  if (!session) throw new AdminAccessError(401);
  const authorizedByHub =
    session.hubAuthorized && session.issuer === hubOidcSettings()?.issuer;
  if (session.permission !== "owner" && !authorizedByHub) {
    throw new AdminAccessError(403);
  }
  return { actorId: session.actorId, displayName: session.displayName };
}

/** Consumes a single-use code from `bun run owner sign-in-code`. */
export async function signInWithCode(input: string) {
  const code = normalizeSignInCode(input);
  if (!code) return null;
  const db = serverDatabase();
  const session = await db.transaction(async (tx) => {
    const [consumed] = await tx
      .delete(adminSignInCode)
      .where(
        and(
          eq(adminSignInCode.codeDigest, credentialDigest(code)),
          gt(adminSignInCode.expiresAt, new Date()),
        ),
      )
      .returning({ actorId: adminSignInCode.actorId });
    if (!consumed) return null;
    const started = await startSession(tx, consumed.actorId);
    return { ...started, actorId: consumed.actorId };
  });

  if (session)
    log.audit("auth.signed_in", { method: "code", actorId: session.actorId });
  else log.audit("auth.sign_in_denied", { method: "code" });
  return session;
}

export async function signOut(headers: Headers) {
  const token = presentedToken(headers);
  if (token)
    await serverDatabase()
      .delete(adminSession)
      .where(eq(adminSession.tokenDigest, credentialDigest(token)));
}
