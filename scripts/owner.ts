import { eq, sql } from "drizzle-orm";
import { createDatabase } from "../src/db/client";
import {
  adminActor,
  authSessions,
  adminSignInCode,
  websiteAdministrator,
} from "../src/db/schema";
import { cliIssuer, issueSignInCode } from "../src/lib/auth/credentials";

const usage =
  "Usage: bun run owner create|sign-in-code|revoke-sessions email, or bun run owner revoke-all-sessions";
const [action, rawEmail, ...extra] = process.argv.slice(2);
try {
  const everyone = action === "revoke-all-sessions";
  if (
    !everyone &&
    (!["create", "sign-in-code", "revoke-sessions"].includes(action) ||
      !rawEmail)
  )
    throw new Error(usage);
  if (extra.length || (everyone && rawEmail)) throw new Error(usage);
  const email = everyone ? "" : rawEmail.trim().toLowerCase();
  if (!everyone && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))
    throw new Error("A valid owner email is required.");
  if (!process.env.DATABASE_URL) throw new Error("DATABASE_URL is required.");
  const { db, close } = createDatabase(process.env.DATABASE_URL);
  try {
    const message = await db.transaction(async (tx) => {
      await tx.execute(sql`select pg_advisory_xact_lock(739861201)`);
      if (everyone) {
        await tx.delete(authSessions);
        await tx.delete(adminSignInCode);
        return "All admin sessions and sign-in codes revoked.";
      }
      const [owner] = await tx
        .select({
          id: adminActor.id,
          issuer: adminActor.providerIssuer,
          subject: adminActor.providerSubject,
        })
        .from(websiteAdministrator)
        .innerJoin(adminActor, eq(adminActor.id, websiteAdministrator.actorId));
      if (action === "create") {
        if (owner)
          throw new Error("Owner already exists; use sign-in-code to log in.");
        const [actor] = await tx
          .insert(adminActor)
          .values({
            providerIssuer: cliIssuer,
            providerSubject: email,
            displayName: "Webbplatsägare",
          })
          .returning({ id: adminActor.id });
        await tx.insert(websiteAdministrator).values({ actorId: actor.id });
        return "Owner created. Run sign-in-code to log in.";
      }
      if (!owner || owner.issuer !== cliIssuer || owner.subject !== email)
        throw new Error("No matching owner; nothing changed.");
      if (action === "sign-in-code") {
        const { code, expiresAt } = await issueSignInCode(tx, owner.id);
        return `Sign-in code: ${code}\nSingle use, valid until ${expiresAt.toLocaleTimeString("sv-SE")}.`;
      }
      await tx
        .delete(authSessions)
        .where(sql`${authSessions.data}->>'actorId' = ${owner.id}`);
      await tx
        .delete(adminSignInCode)
        .where(eq(adminSignInCode.actorId, owner.id));
      return "Owner sessions and sign-in codes revoked.";
    });
    console.log(message);
  } finally {
    await close();
  }
} catch (error) {
  // Never print database/adapter errors, which may include bound credentials.
  const message =
    error instanceof Error && !("query" in error) && !("cause" in error)
      ? error.message
      : "Owner command failed; no changes committed. Check identity and migrated database.";
  console.error(message);
  process.exitCode = 1;
}
