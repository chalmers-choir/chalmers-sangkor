import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import * as schema from "./schema";

/** Creates a connection for server or CLI use. Call close() when its owner exits. */
export function createDatabase(url: string) {
  const client = postgres(url, { max: 5, connect_timeout: 10 });
  return { db: drizzle(client, { schema }), close: () => client.end() };
}
