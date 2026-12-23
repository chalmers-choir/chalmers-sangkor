import assert from "node:assert/strict";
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
  await run("cli.ts", "owner", "create", "operator@example.test", "--yes");
  await run(
    "cli.ts",
    "owner",
    "revoke-sessions",
    "operator@example.test",
    "--yes",
  );
  await run("--bun", "next", "build");
  server = Bun.spawn(["sh", "deploy/start.sh"], {
    env,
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
