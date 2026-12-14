import { sql } from "drizzle-orm";
import { createDatabase } from "../src/db/client";
import { mediaVersions, publicationUnits } from "../src/db/schema";

if (!process.env.DATABASE_URL)
  throw new Error(
    "Set DATABASE_URL, for example with --env-file=.local/runtime.env.",
  );

const { db, close } = createDatabase(process.env.DATABASE_URL);
try {
  await db.execute(sql`select 1`);
  await db.select().from(publicationUnits).limit(1);
  await db.select().from(mediaVersions).limit(1);
  console.log("Postgres connection and migrated Drizzle tables are healthy.");
} finally {
  await close();
}
