import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";

/** Creates a connection for server or CLI use. Call close() when its owner exits. */
export function createDatabase(url: string) {
  const client = postgres(url, { max: 5, connect_timeout: 10 });
  return { db: drizzle({ client }), close: () => client.end() };
}
