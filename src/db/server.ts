import "server-only";
import { createDatabase } from "./client";

let connection: ReturnType<typeof createDatabase> | undefined;

/** Shared process-lifetime connection for content stores and local authentication. */
export function contentDatabase() {
  if (!connection) {
    const { DATABASE_URL } = process.env;
    if (!DATABASE_URL)
      throw new Error("Configure DATABASE_URL for content storage.");
    connection = createDatabase(DATABASE_URL);
  }
  return connection.db;
}
