import { eq } from "drizzle-orm";

import { bookieFeedSnapshots } from "@/db/schema";
import type { PublicationDatabase } from "@/lib/publication/store";

import { parseBookieFeed, type Concert } from "./feed";

/** Replaces the last-known-good feed. Call only with a feed that validated. */
export async function saveFeedSnapshot(
  db: PublicationDatabase,
  origin: string,
  concerts: Concert[],
) {
  const snapshot = { concerts, syncedAt: new Date() };

  await db
    .insert(bookieFeedSnapshots)
    .values({ origin, ...snapshot })
    .onConflictDoUpdate({ target: bookieFeedSnapshots.origin, set: snapshot });
}

/** The last feed this Bookie sent, however old, or null before the first sync. */
export async function readFeedSnapshot(
  db: PublicationDatabase,
  origin: string,
) {
  const [saved] = await db
    .select()
    .from(bookieFeedSnapshots)
    .where(eq(bookieFeedSnapshots.origin, origin));
  if (!saved) return null;

  return {
    concerts: parseBookieFeed(saved.concerts),
    syncedAt: saved.syncedAt,
  };
}
