import { databaseSessions, type HubIdentity } from "@chalmers-choir/auth";
import { postgresSessions } from "@chalmers-choir/auth/db";
import { z } from "zod";
import type {
  PublicationDatabase,
  PublicationTransaction,
} from "@/lib/publication/store";
import { authCookies } from "./cookie-settings";

const payload = z.object({ actorId: z.uuid() });
type SessionData = z.infer<typeof payload>;
type Database = PublicationDatabase | PublicationTransaction;

export function sessionStore(db: Database) {
  return postgresSessions(
    db,
    (value): value is SessionData => payload.safeParse(value).success,
  );
}

export function websiteSessions(db: Database) {
  return databaseSessions(sessionStore(db), authCookies());
}

// Only the authorized Hub callback supplies a verified identity; code/dev sessions are local.
export function startSession(
  db: Database,
  actorId: string,
  identity?: HubIdentity,
) {
  return websiteSessions(db).start({ actorId }, identity);
}

export function readSessionCookie(headers: Headers) {
  return authCookies().read("session", headers.get("cookie"));
}
