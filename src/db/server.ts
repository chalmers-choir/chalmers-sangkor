import "server-only";
import { createDatabase } from "./client";

let database: ReturnType<typeof createDatabase>["db"] | undefined;

/** The application's shared connection, opened on first use. */
export function serverDatabase() {
  if (database) return database;
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error("Configure DATABASE_URL.");
  return (database = createDatabase(url).db);
}
