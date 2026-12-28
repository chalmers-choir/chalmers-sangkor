import { sql } from "drizzle-orm";
import { createDatabase } from "../src/db/client";
import {
  bookieFeedSnapshots,
  mediaVersions,
  storedFiles,
  publicationUnits,
} from "../src/db/schema";

if (!process.env.DATABASE_URL)
  throw new Error(
    "Set DATABASE_URL, for example with --env-file=.local/runtime.env.",
  );

const { db, close } = createDatabase(process.env.DATABASE_URL);
try {
  await db.execute(sql`select 1`);
  await db.select().from(publicationUnits).limit(1);
  await db.select().from(mediaVersions).limit(1);
  await db.select().from(storedFiles).limit(1);
  const snapshots = await db.select().from(bookieFeedSnapshots);
  console.log("Postgres connection and migrated Drizzle tables are healthy.");
  for (const { origin, syncedAt } of snapshots)
    console.log(
      `Concerts last synchronized from ${origin}: ${syncedAt.toISOString()}`,
    );
  if (!snapshots.length)
    console.log("Concerts have never been synchronized from Bookie.");
} finally {
  await close();
}
