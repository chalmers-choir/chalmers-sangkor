// Shared by the server and the owner CLI, so it must not import server-only code.
import { randomInt } from "node:crypto";
import { sessionDigest, sessionToken } from "@chalmers-choir/auth";
import { eq } from "drizzle-orm";
import type { PublicationDatabase } from "@/lib/publication/store";
import { adminSession, adminSignInCode } from "@/db/schema";

/** Owners created with `bun run owner create`; the subject is their email. */
export const cliIssuer = "chalmers-sangkor:cli";

/** Seeded identities for `next dev` only; see ./dev.ts. */
export const devIssuer = "chalmers-sangkor:local-development";
export const sessionLifetimeMs = 8 * 60 * 60 * 1000;
export const signInCodeLifetimeMs = 15 * 60 * 1000;

/** Stored form of a session token or sign-in code. Raw values are never persisted. */
export const credentialDigest = sessionDigest;

export function isSessionToken(value: unknown): value is string {
  return typeof value === "string" && /^[A-Za-z0-9_-]{43}$/.test(value);
}

export async function startSession(
  db: Pick<PublicationDatabase, "insert">,
  actorId: string,
  {
    hubAuthorized = false,
    hubSessionId,
    hubLoginStartedAt,
  }: {
    hubAuthorized?: boolean;
    hubSessionId?: string;
    hubLoginStartedAt?: Date;
  } = {},
) {
  const token = sessionToken();
  const createdAt = new Date();
  const expiresAt = new Date(createdAt.getTime() + sessionLifetimeMs);
  await db.insert(adminSession).values({
    tokenDigest: credentialDigest(token),
    actorId,
    expiresAt,
    createdAt,
    hubAuthorized,
    hubSessionId,
    hubLoginStartedAt,
  });
  return { token, expiresAt };
}

// Crockford base32: no I, L, O or U, so codes read aloud or copied by hand survive.
const alphabet = "0123456789ABCDEFGHJKMNPQRSTVWXYZ";
const codeLength = 12;

/**
 * Canonical form of a typed code, or null if it cannot be one. Twelve characters
 * give 60 bits; with a 15-minute lifetime that needs no attempt limiting.
 */
export function normalizeSignInCode(input: string) {
  const code = input
    .toUpperCase()
    .replace(/[\s-]/g, "")
    .replace(/O/g, "0")
    .replace(/[IL]/g, "1");
  return code.length === codeLength &&
    [...code].every((c) => alphabet.includes(c))
    ? code
    : null;
}

/** Replaces any outstanding code for the actor. Call inside a transaction. */
export async function issueSignInCode(
  tx: Pick<PublicationDatabase, "insert" | "delete">,
  actorId: string,
) {
  const code = Array.from(
    { length: codeLength },
    () => alphabet[randomInt(alphabet.length)],
  ).join("");
  const expiresAt = new Date(Date.now() + signInCodeLifetimeMs);
  await tx.delete(adminSignInCode).where(eq(adminSignInCode.actorId, actorId));
  await tx
    .insert(adminSignInCode)
    .values({ codeDigest: credentialDigest(code), actorId, expiresAt });
  return { code: code.match(/.{4}/g)!.join("-"), expiresAt };
}
