import { defineConfig } from "drizzle-kit";

// Only the commands that connect to a database need it.
const url = process.env.DATABASE_URL;

export default defineConfig({
  schema: "./src/db/schema.ts",
  out: "./drizzle",
  dialect: "postgresql",
  ...(url && { dbCredentials: { url } }),
  strict: true,
  verbose: true,
});
