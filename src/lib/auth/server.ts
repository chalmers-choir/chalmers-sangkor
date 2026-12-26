import "server-only";
import { and, eq, gt } from "drizzle-orm";
import { serverDatabase } from "@/db/server";
import {
  adminActor,
  adminSession,
  adminSignInCode,
  websiteAdministrator,
} from "@/db/schema";
import { log } from "@/lib/log";
import {
  credentialDigest,
  normalizeSignInCode,
  startSession,
} from "./credentials";
import { hubOidcSettings } from "./hub-oidc-settings";
import { authCookies, presentedSessionToken } from "./cookie-settings";
export { sessionCookie } from "./cookie-settings";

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
  const url = process.env.APP_ORIGIN;
  if (!url) throw new Error("Configure APP_ORIGIN.");
  return new URL(url);
}

/** Rejects cross-site form posts and fetches, including login CSRF. */
export function isSameOrigin(request: Request) {
  return request.headers.get("origin") === siteUrl().origin;
}

export function clearedSessionCookie() {
  return authCookies().clear("session");
}

/** Call beside every protected read/write, including handlers and server actions. */
export async function requireWebsiteOwner(headers: Headers) {
  const token = presentedSessionToken(headers);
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
    session.hubAuthorized &&
    session.issuer === hubOidcSettings()?.expectedIssuer;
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
  const token = presentedSessionToken(headers);
  if (!token) return;
  const [revoked] = await serverDatabase()
    .delete(adminSession)
    .where(eq(adminSession.tokenDigest, credentialDigest(token)))
    .returning({ actorId: adminSession.actorId });
  if (revoked) log.audit("auth.signed_out", { actorId: revoked.actorId });
}
