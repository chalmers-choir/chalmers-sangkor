import { and, eq, lt, lte, inArray, sql, gte, or, isNull } from "drizzle-orm";
import type { LogoutEvent } from "@chalmers-choir/auth";

import {
  adminActor,
  adminSession,
  adminLoginReplay,
  adminLogoutReplay,
} from "@/db/schema";
import type { PublicationDatabase } from "@/lib/publication/store";

/** Claim the transaction once, even if two requests use the same signed cookie. */
export async function consumeLogin(
  db: PublicationDatabase,
  digest: string,
  expiresAt: number,
) {
  return db.transaction(async (tx) => {
    await tx
      .delete(adminLoginReplay)
      .where(lt(adminLoginReplay.expiresAt, new Date()));
    const [claimed] = await tx
      .insert(adminLoginReplay)
      .values({ digest, expiresAt: new Date(expiresAt) })
      .onConflictDoNothing()
      .returning({ digest: adminLoginReplay.digest });
    return Boolean(claimed);
  });
}

// Serialize revocation and login creation for the same trusted issuer.
async function lockIssuer(
  tx: Pick<PublicationDatabase, "execute">,
  issuer: string,
) {
  await tx.execute(
    sql`SELECT pg_advisory_xact_lock(hashtextextended(${issuer}, 0))`,
  );
}

export async function ensureLoginNotRevoked(
  tx: Pick<PublicationDatabase, "execute" | "select">,
  identity: { issuer: string; subject: string; sid?: string },
  startedAt: number,
) {
  await lockIssuer(tx, identity.issuer);
  const [revoked] = await tx
    .select({ jti: adminLogoutReplay.jti })
    .from(adminLogoutReplay)
    .where(
      and(
        eq(adminLogoutReplay.issuer, identity.issuer),
        gte(adminLogoutReplay.issuedAt, new Date(startedAt - 999)),
        or(
          isNull(adminLogoutReplay.subject),
          eq(adminLogoutReplay.subject, identity.subject),
        ),
        identity.sid
          ? or(
              isNull(adminLogoutReplay.sid),
              eq(adminLogoutReplay.sid, identity.sid),
            )
          : isNull(adminLogoutReplay.sid),
      ),
    )
    .limit(1);
  if (revoked) throw new Error("Login revoked.");
}

/** The actor supplies the verified issuer and subject; only Hub-authorized sessions are revoked. */
export async function revokeHubSessions(
  db: PublicationDatabase,
  event: LogoutEvent,
) {
  if (!event.subject && !event.sid) throw new Error("Invalid logout target.");
  return db.transaction(async (tx) => {
    await lockIssuer(tx, event.issuer);
    await tx
      .delete(adminLogoutReplay)
      .where(lt(adminLogoutReplay.expiresAt, new Date()));
    const [claimed] = await tx
      .insert(adminLogoutReplay)
      .values({
        issuer: event.issuer,
        jti: event.jti,
        subject: event.subject,
        sid: event.sid,
        issuedAt: new Date(event.issuedAt),
        // Keep markers past the shared verifier's acceptance window.
        expiresAt: new Date(Date.now() + 12 * 60 * 60 * 1000),
      })
      .onConflictDoNothing()
      .returning({ jti: adminLogoutReplay.jti });
    if (!claimed) return 0;
    const actors = tx
      .select({ id: adminActor.id })
      .from(adminActor)
      .where(
        and(
          eq(adminActor.providerIssuer, event.issuer),
          event.subject
            ? eq(adminActor.providerSubject, event.subject)
            : undefined,
        ),
      );
    // OIDC iat is whole seconds. Revoke sessions created during that second as well.
    const revoked = await tx
      .delete(adminSession)
      .where(
        and(
          eq(adminSession.hubAuthorized, true),
          inArray(adminSession.actorId, actors),
          event.sid ? eq(adminSession.hubSessionId, event.sid) : undefined,
          lte(
            sql`coalesce(${adminSession.hubLoginStartedAt}, ${adminSession.createdAt})`,
            new Date(event.issuedAt + 999),
          ),
        ),
      )
      .returning({ digest: adminSession.tokenDigest });
    return revoked.length;
  });
}
