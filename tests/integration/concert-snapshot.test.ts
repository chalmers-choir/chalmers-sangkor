import { afterAll, expect, test } from "bun:test";
import { eq } from "drizzle-orm";

import { createDatabase } from "../../src/db/client";
import { bookieFeedSnapshots } from "../../src/db/schema";
import { parseBookieFeed } from "../../src/features/concerts/feed";
import {
  readFeedSnapshot,
  saveFeedSnapshot,
} from "../../src/features/concerts/snapshot";
import { bookieFeed } from "../support/bookie-fixtures";
import { requireDisposableDatabase } from "./disposable";

requireDisposableDatabase();

const { db, close } = createDatabase(process.env.DATABASE_URL!);
const origin = "https://snapshot.bookie.example";
const concerts = parseBookieFeed(bookieFeed(origin));
const thisSnapshot = eq(bookieFeedSnapshots.origin, origin);

afterAll(async () => {
  await db.delete(bookieFeedSnapshots).where(thisSnapshot);
  await close();
});

test("the last validated feed and its sync time are kept per Bookie", async () => {
  expect(await readFeedSnapshot(db, origin)).toBeNull();

  await saveFeedSnapshot(db, origin, concerts);
  const first = (await readFeedSnapshot(db, origin))!;
  expect(first.concerts).toEqual(concerts);

  await saveFeedSnapshot(db, origin, concerts.slice(1));
  const second = (await readFeedSnapshot(db, origin))!;
  expect(second.concerts).toEqual(concerts.slice(1));
  expect(second.syncedAt.getTime()).toBeGreaterThanOrEqual(
    first.syncedAt.getTime(),
  );

  expect(await readFeedSnapshot(db, "https://other.example")).toBeNull();
});

test("a stored feed that no longer fits the schema is refused", async () => {
  await db
    .update(bookieFeedSnapshots)
    .set({ concerts: [{ slug: "Not A Slug" }] })
    .where(thisSnapshot);

  expect(readFeedSnapshot(db, origin)).rejects.toThrow();
});
