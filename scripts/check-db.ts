import { sql } from "drizzle-orm";
import { createDatabase } from "../src/db/client";
import { concerts, performances } from "../src/db/schema";

if (!process.env.DATABASE_URL)
  throw new Error("Copy .env.example to .env first.");
const { db, close } = createDatabase(process.env.DATABASE_URL);
try {
  await db.execute(sql`select 1`);
  await db.select().from(concerts).limit(1);
  await db.select().from(performances).limit(1);
  console.log("Postgres connection and migrated Drizzle tables are healthy.");
} finally {
  await close();
}
