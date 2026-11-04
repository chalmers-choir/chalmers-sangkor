export function requireDisposableDatabase() {
  const url = new URL(
    process.env.DATABASE_URL ?? "postgres://unconfigured.invalid",
  );
  if (
    process.env.CHOIR_DISPOSABLE_DATABASE !== "true" ||
    url.hostname !== "127.0.0.1"
  ) {
    throw new Error(
      "Integration fixtures require isolated local PostgreSQL. Run bun run test:server.",
    );
  }
}
