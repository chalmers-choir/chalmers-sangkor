import postgres from "postgres";

// Explicit first-install operation. Run against the administrative DATABASE_URL.
const password = process.env.APP_DATABASE_PASSWORD;
if (!password || !/^[a-f0-9]{64}$/.test(password))
  throw new Error(
    "APP_DATABASE_PASSWORD must be 64 lowercase hexadecimal characters.",
  );
if (!process.env.DATABASE_URL) throw new Error("DATABASE_URL is required.");
const sql = postgres(process.env.DATABASE_URL, { max: 1 });
try {
  await sql.begin(async (tx) => {
    const exists = await tx`select 1 from pg_roles where rolname = 'website'`;
    if (exists.length)
      throw new Error(
        "The website role already exists; bootstrap will not change its password.",
      );
    // Password is restricted to hex above; DDL does not accept bind parameters here.
    await tx.unsafe(`CREATE ROLE website LOGIN PASSWORD '${password}'`);
    await tx`GRANT CONNECT ON DATABASE choir TO website`;
    await tx`GRANT USAGE ON SCHEMA public TO website`;
    await tx`GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO website`;
    await tx`GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO website`;
    await tx`ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT SELECT, INSERT, UPDATE, DELETE ON TABLES TO website`;
    await tx`ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT USAGE, SELECT ON SEQUENCES TO website`;
  });
  console.log(
    "Runtime database role created; administrative access remains separate.",
  );
} finally {
  await sql.end();
}
