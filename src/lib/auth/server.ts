import "server-only";
import { and, eq, gt } from "drizzle-orm";
import { serverDatabase } from "@/db/server";
import { adminActor, adminSignInCode, websiteAdministrator } from "@/db/schema";
import { log } from "@/lib/log";
import { credentialDigest, normalizeSignInCode } from "./credentials";
import { websiteAuth } from "./application-auth";
import { authCookies } from "./cookie-settings";
import { readSessionCookie, startSession, websiteSessions } from "./sessions";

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
  return websiteAuth().origin;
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
  const db = serverDatabase();
  const session = await websiteSessions(db).read(readSessionCookie(headers));
  if (!session) throw new AdminAccessError(401);
  const [actor] = await db
    .select({
      actorId: adminActor.id,
      displayName: adminActor.displayName,
      issuer: adminActor.providerIssuer,
      subject: adminActor.providerSubject,
      permission: websiteAdministrator.permission,
    })
    .from(adminActor)
    .leftJoin(
      websiteAdministrator,
      eq(websiteAdministrator.actorId, adminActor.id),
    )
    .where(eq(adminActor.id, session.data.actorId));
  if (!actor) throw new AdminAccessError(401);
  const authorizedByHub =
    session.identity &&
    session.identity.issuer === websiteAuth().config?.expectedIssuer &&
    session.identity.issuer === actor.issuer &&
    session.identity.subject === actor.subject;
  if (actor.permission !== "owner" && !authorizedByHub)
    throw new AdminAccessError(403);
  return { actorId: actor.actorId, displayName: actor.displayName };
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
  const sessions = websiteSessions(serverDatabase());
  const cookie = readSessionCookie(headers);
  const session = await sessions.read(cookie);
  await sessions.end(cookie);
  if (session) log.audit("auth.signed_out", { actorId: session.data.actorId });
}
