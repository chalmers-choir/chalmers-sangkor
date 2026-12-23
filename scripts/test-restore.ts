// Rehearses a dump and restore between two disposable databases. Never point it at a real one.
import assert from "node:assert/strict";
import { mkdtemp, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { $ } from "bun";

const email = "owner@example.test";
const source = await mkdtemp(join(tmpdir(), "choir-restore-source-"));
const target = await mkdtemp(join(tmpdir(), "choir-restore-target-"));

async function container(directory: string): Promise<string> {
  const state = await readFile(join(directory, "state.json"), "utf8");
  return JSON.parse(state).container;
}

function inEnvironment(directory: string, ...args: string[]) {
  return $`bun --env-file=${join(directory, "runtime.env")} ${args}`;
}

/** The database as SQL, without the random token pg_dump puts around it. */
async function contents(name: string) {
  const sql =
    await $`docker exec ${name} pg_dump -U choir -d choir --no-owner --no-privileges`.text();
  return sql.replace(/^\\(un)?restrict .*$/gm, "");
}

try {
  await $`bun scripts/local-db.ts up ${source}`;
  await $`bun scripts/local-db.ts up ${target}`;
  await inEnvironment(source, "run", "db:migrate");
  await inEnvironment(source, "scripts/seed.ts");
  await inEnvironment(source, "scripts/owner.ts", "create", email);

  const from = await container(source);
  const to = await container(target);
  await $`docker exec ${from} pg_dump -U choir -d choir -Fc --no-owner --no-privileges | docker exec -i ${to} pg_restore -U choir -d choir --exit-on-error --no-owner --no-privileges`;

  assert(
    (await contents(from)) === (await contents(to)),
    "The restored database differs from the original.",
  );
  await inEnvironment(target, "scripts/check-db.ts");
  await inEnvironment(
    target,
    "scripts/owner.ts",
    "sign-in-code",
    email,
  ).quiet();
  console.log("The restored database is identical and usable.");
} finally {
  for (const directory of [source, target]) {
    await $`bun scripts/local-db.ts down ${directory}`.nothrow();
    await rm(directory, { recursive: true, force: true });
  }
}
