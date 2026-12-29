import { createDatabase } from "../src/db/client";

// The application role cannot read the Drizzle ledger.
export async function checkMigrationMarkers() {
  console.log(
    "Schema markers only. Check the migrate service logs for full migration status.",
  );
  if (!process.env.DATABASE_URL) {
    console.error("DATABASE_URL is missing.");
    return 1;
  }
  const { db, close } = createDatabase(process.env.DATABASE_URL);
  try {
    const [row] = await db.$client<
      {
        shared_auth: boolean;
        legacy_removed: boolean;
        feed_snapshot: boolean;
      }[]
    >`
      select to_regclass('public.auth_session') is not null and
      to_regclass('public.auth_login') is not null and
      to_regclass('public.auth_logout') is not null and
      to_regclass('public.admin_session') is null as shared_auth,
      to_regclass('public.concerts') is null and
      to_regclass('public.performances') is null and
      to_regtype('public.publication_status') is null as legacy_removed,
      to_regclass('public.bookie_feed_snapshot') is not null as feed_snapshot
    `;
    console.log(
      "Shared auth tables (legacy sessions removed):",
      row.shared_auth ? "present" : "missing or inaccessible",
    );
    console.log(
      "0009 Legacy concert tables and status type:",
      row.legacy_removed ? "absent" : "still present",
    );
    console.log(
      "0010 Bookie feed snapshot table:",
      row.feed_snapshot ? "present" : "missing or inaccessible",
    );
    return row.shared_auth && row.legacy_removed && row.feed_snapshot ? 0 : 1;
  } catch {
    console.error("Cannot inspect the schema. Check database access.");
    return 1;
  } finally {
    await close();
  }
}
