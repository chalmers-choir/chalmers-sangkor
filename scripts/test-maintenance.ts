import assert from "node:assert/strict";
import { createHash, randomUUID } from "node:crypto";
import { applicationStorage, StorageError } from "@chalmers-choir/storage";
import { storedFiles } from "@chalmers-choir/storage/files";
import { authSessions } from "@chalmers-choir/auth/db";
import { sessionDigest } from "@chalmers-choir/auth";
import { eq } from "drizzle-orm";
import { createDatabase } from "../src/db/client";
import { mkdtemp, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { startBookieStub } from "../tests/support/bookie-stub";

const directory = await mkdtemp(join(tmpdir(), "cli-test-"));
const env: NodeJS.ProcessEnv = { ...process.env, HOSTNAME: "127.0.0.1" };
let server: ReturnType<typeof Bun.spawn> | undefined;
let bookie: Awaited<ReturnType<typeof startBookieStub>> | undefined;

async function run(...args: string[]) {
  const child = Bun.spawn(["bun", ...args], {
    env,
    stdout: "inherit",
    stderr: "inherit",
  });
  assert.equal(await child.exited, 0, args.join(" "));
}

// Each cleanup entry point gets a real expired row and object in this disposable site.
async function dueFile() {
  const { db, close } = createDatabase(env.DATABASE_URL!);
  const objects = applicationStorage("chalmers-sangkor", env, {
    local: "required",
  });
  const id = randomUUID();
  const key = `files/${id}`;
  const bytes = new TextEncoder().encode("expired fixture");
  try {
    await objects.write(key, bytes, "application/octet-stream");
    await db.insert(storedFiles).values({
      id,
      digest: createHash("sha256").update(bytes).digest("hex"),
      deleteAfter: new Date(Date.now() - 60_000),
    });
  } finally {
    await close();
  }
  return async () => {
    const { db, close } = createDatabase(env.DATABASE_URL!);
    try {
      for (let attempt = 0; attempt < 50; attempt++) {
        const rows = await db
          .select()
          .from(storedFiles)
          .where(eq(storedFiles.id, id));
        if (!rows.length) break;
        await Bun.sleep(100);
      }
      assert.equal(
        (await db.select().from(storedFiles).where(eq(storedFiles.id, id)))
          .length,
        0,
      );
      await assert.rejects(
        objects.stat(key),
        (error) => error instanceof StorageError && error.kind === "missing",
      );
    } finally {
      await close();
    }
  };
}

async function expiredSession() {
  const digest = sessionDigest(randomUUID());
  const { db, close } = createDatabase(env.DATABASE_URL!);
  try {
    await db.insert(authSessions).values({
      tokenDigest: digest,
      data: { actorId: randomUUID() },
      issuedAt: new Date(Date.now() - 120_000),
      expiresAt: new Date(Date.now() - 60_000),
    });
  } finally {
    await close();
  }
  return async () => {
    const { db, close } = createDatabase(env.DATABASE_URL!);
    try {
      for (let attempt = 0; attempt < 50; attempt++) {
        if (
          !(
            await db
              .select()
              .from(authSessions)
              .where(eq(authSessions.tokenDigest, digest))
          ).length
        )
          return;
        await Bun.sleep(100);
      }
      assert.fail("Expired auth session was not removed");
    } finally {
      await close();
    }
  };
}

try {
  await run("scripts/local-db.ts", "up", directory);
  const settings = await readFile(join(directory, "runtime.env"), "utf8");
  for (const line of settings.trim().split("\n")) {
    const split = line.indexOf("=");
    Object.assign(env, { [line.slice(0, split)]: line.slice(split + 1) });
  }
  assert.equal(env.CHOIR_DISPOSABLE_DATABASE, "true");
  assert.equal(new URL(env.DATABASE_URL!).hostname, "127.0.0.1");
  const site = env.APP_ORIGIN!;
  bookie = await startBookieStub(site);
  Object.assign(env, { BOOKIE_URL: bookie.origin });
  await run("run", "db:migrate");
  await run("cli.ts", "features");
  await run("cli.ts", "db", "check");
  const verifyManualCleanup = await dueFile();
  await run("cli.ts", "storage", "cleanup", "--yes");
  await verifyManualCleanup();
  const verifyManualAuth = await expiredSession();
  await run("cli.ts", "auth", "cleanup", "--yes");
  await verifyManualAuth();
  await run("cli.ts", "owner", "create", "operator@example.test", "--yes");
  await run(
    "cli.ts",
    "owner",
    "revoke-sessions",
    "operator@example.test",
    "--yes",
  );
  await run("--bun", "next", "build");
  const verifyStartupCleanup = await dueFile();
  const verifyStartupAuth = await expiredSession();
  server = Bun.spawn(["sh", "deploy/start.sh"], {
    env: { ...env, NODE_ENV: "production", CHOIR_DISPOSABLE_RUNTIME: "true" },
    stdout: "inherit",
    stderr: "inherit",
  });
  for (let i = 0; i < 100; i++) {
    if (
      await fetch(site + "/api/health/")
        .then((r) => r.ok)
        .catch(() => false)
    )
      break;
    await Bun.sleep(200);
  }
  await run("cli.ts", "health");
  await verifyStartupCleanup();
  await verifyStartupAuth();
  const home = async () => {
    const response = await fetch(site + "/");
    assert.equal(response.status, 200);
    return (await response.text()).includes("Röster som");
  };
  assert.equal(await home(), false);
  await run("cli.ts", "db", "seed", "--yes");
  for (const authorization of ["", "Bearer " + crypto.randomUUID()]) {
    const denied = await fetch(site + "/api/maintenance/cache/", {
      method: "POST",
      headers: { authorization },
    });
    assert.equal(denied.status, 403);
  }
  assert.equal(await home(), false);
  await run("cli.ts", "cache", "clear", "--yes");
  assert.equal(await home(), true);
  assert.equal(server.exitCode, null);
  console.log("Seeded homepage visible without restarting.");
} finally {
  server?.kill();
  if (server) await server.exited;
  bookie?.stop();
  await run("scripts/local-db.ts", "down", directory);
  await rm(directory, { recursive: true, force: true });
}
