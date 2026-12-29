import "server-only";
import { serverDatabase } from "@/db/server";
import { adminActor, websiteAdministrator } from "@/db/schema";
import { devIssuer } from "./credentials";
import { startSession } from "./sessions";
import { websiteRuntime } from "@/lib/runtime";

export type DevRole = "owner" | "non-owner";

/**
 * One-click sign-in for `next dev` against a local database. Production builds
 * never pass the NODE_ENV check, and the flag must still be set explicitly.
 */
export function devSignInEnabled() {
  if (process.env.CHOIR_DEV_SIGN_IN !== "true") return false;
  const runtime = websiteRuntime();
  if (runtime.mode !== "local" || !runtime.origin) return false;
  const host = new URL(process.env.DATABASE_URL ?? "postgres://invalid")
    .hostname;
  if (!["127.0.0.1", "localhost", "[::1]"].includes(host))
    throw new Error("Development sign-in requires a local DATABASE_URL.");
  return true;
}

const fixtures = {
  owner: "Lokal ägare",
  "non-owner": "Lokal besökare utan behörighet",
} satisfies Record<DevRole, string>;

/** Signs in as the site's owner (seeding one if none exists) or as a non-owner. */
export async function devSignIn(role: DevRole) {
  const db = serverDatabase();
  return db.transaction(async (tx) => {
    const [fixture] = await tx
      .insert(adminActor)
      .values({
        providerIssuer: devIssuer,
        providerSubject: role,
        displayName: fixtures[role],
      })
      .onConflictDoUpdate({
        target: [adminActor.providerIssuer, adminActor.providerSubject],
        set: { displayName: fixtures[role] },
      })
      .returning({ id: adminActor.id });
    if (role === "non-owner") return startSession(tx, fixture.id);
    // The site has a single owner: reuse one made with the CLI if it exists.
    await tx
      .insert(websiteAdministrator)
      .values({ actorId: fixture.id })
      .onConflictDoNothing();
    const [owner] = await tx
      .select({ actorId: websiteAdministrator.actorId })
      .from(websiteAdministrator);
    return startSession(tx, owner.actorId);
  });
}
