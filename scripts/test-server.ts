import { mkdtemp, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { startBookieStub } from "../tests/support/bookie-stub";

const stages = ["integration", "smoke", "e2e"] as const;
type Stage = (typeof stages)[number];

const usage = `Usage: bun scripts/test-server.ts [${stages.join("|")}]... [--reuse-build]`;
const args = process.argv.slice(2);
// Skips `next build`, for repeated runs while only tests change.
const reuseBuild = args.includes("--reuse-build");
const named = args.filter((arg) => arg !== "--reuse-build");
if (!named.every((arg) => (stages as readonly string[]).includes(arg)))
  throw new Error(usage);

function selected(stage: Stage) {
  return !named.length || named.includes(stage);
}

const directory = await mkdtemp(join(tmpdir(), "choir-server-test-"));
const script = join(process.cwd(), "scripts/local-db.ts");

let server: ReturnType<typeof Bun.spawn> | undefined;
let bookie: Awaited<ReturnType<typeof startBookieStub>> | undefined;

async function run(args: string[], env = process.env) {
  const child = Bun.spawn(args, {
    env,
    stdin: "inherit",
    stdout: "inherit",
    stderr: "inherit",
  });
  if ((await child.exited) !== 0)
    throw new Error(`Check failed: ${args.slice(0, 3).join(" ")}`);
}

async function startServer(env: NodeJS.ProcessEnv) {
  server = Bun.spawn(
    [
      "node",
      "node_modules/next/dist/bin/next",
      "start",
      "--hostname",
      "127.0.0.1",
    ],
    {
      env,
      stdout: "inherit",
      stderr: "inherit",
    },
  );
  let ready = false;
  for (let attempt = 0; attempt < 80; attempt++) {
    if (server.exitCode !== null)
      throw new Error("Production server exited before readiness.");
    try {
      if ((await fetch(env.APP_ORIGIN!)).ok) {
        ready = true;
        break;
      }
    } catch {}
    await Bun.sleep(250);
  }
  if (!ready) throw new Error("Production server did not become ready.");
}

async function restartServer(env: NodeJS.ProcessEnv) {
  server!.kill("SIGTERM");
  await server!.exited;
  await startServer(env);
}

function testFiles(
  names: string[],
  env: NodeJS.ProcessEnv,
  ...flags: string[]
) {
  const files = names.map((name) => `tests/integration/${name}.test.ts`);
  return run(["bun", "test", ...flags, ...files], env);
}

/** Database and storage behavior, without a running site. Creates the owner. */
async function integration(env: NodeJS.ProcessEnv) {
  await testFiles(
    [
      "owner-command",
      "publication",
      "media",
      "media-lifecycle",
      "concert-snapshot",
    ],
    env,
  );
  // The features' server code imports `server-only`, which needs this condition.
  await testFiles(["owner-access"], env, "--conditions=react-server");
}

/** The production build has no database, storage or Bookie, as in deploy/Dockerfile. */
async function build(env: NodeJS.ProcessEnv) {
  await run(["bun", "run", "build"], {
    ...process.env,
    NEXT_DIST_DIR: env.NEXT_DIST_DIR,
    EXPOSE_TESTING_API: "1",
    DATABASE_URL: "",
    BOOKIE_URL: "",
  });
}

/** The production server over HTTP: boundaries, public pages and a Bookie outage. */
async function smoke(env: NodeJS.ProcessEnv, bookieOrigin: string) {
  await testFiles(
    ["choir-boundary", "faqs-boundary", "front-page-boundary"],
    env,
  );
  await restartServer(env);
  await testFiles(
    [
      "auth-boundary",
      "concert-boundary",
      "bookie-concerts",
      "media-boundary",
      "recruitment-boundary",
      "contacts-boundary",
      "announcement-boundary",
    ],
    env,
  );
  await run(["bun", "run", "check:server"], env);

  // A replacement container while Bookie is down: no process or disk cache,
  // only the database.
  await fetch(`${bookieOrigin}/__stub/feed`, {
    method: "PUT",
    body: JSON.stringify({ down: true }),
  });
  server!.kill("SIGTERM");
  await server!.exited;
  await rm(join(env.NEXT_DIST_DIR!, "cache"), { recursive: true, force: true });
  await startServer(env);
  await testFiles(["bookie-outage"], env);

  // Restart the same application/database and verify the public pages again.
  await restartServer(env);
  await run(["bun", "run", "check:server"], env);
}

/** Playwright journeys on desktop and mobile. */
async function e2e(env: NodeJS.ProcessEnv) {
  // Recovery tests publish altered fixtures. Run them after both regular projects.
  const recoverySpec = "publication-recovery\\.spec\\.ts";
  for (const filter of ["--grep-invert", "--grep"]) {
    for (const project of ["desktop", "mobile"]) {
      await restartServer(env);
      await run(
        [
          "node",
          "node_modules/@playwright/test/cli.js",
          "test",
          "--max-failures=1",
          `--project=${project}`,
          filter,
          recoverySpec,
        ],
        { ...env, TEST_EXTERNAL_SERVER: "1" },
      );
    }
  }
}

try {
  await run(["bun", script, "up", directory]);
  const local = Object.fromEntries(
    (await readFile(join(directory, "runtime.env"), "utf8"))
      .trim()
      .split("\n")
      .map((line) => {
        const at = line.indexOf("=");
        return [line.slice(0, at), line.slice(at + 1)];
      }),
  );
  // Runtime services are deliberately absent during compilation.
  bookie = await startBookieStub(new URL(local.APP_ORIGIN).origin);
  const env: NodeJS.ProcessEnv = {
    ...process.env,
    ...local,
    EXPOSE_TESTING_API: "1",
    NEXT_DIST_DIR: ".next-build",
    OIDC_ISSUER: "https://hub.example.test/api/auth",
    OIDC_CLIENT_ID: "disposable-test-client",
    OIDC_CLIENT_SECRET: "disposable-test-secret",
    BOOKIE_URL: bookie.origin,
    REVALIDATION_TOKEN_ISSUER: bookie.issuer,
  };
  await run(["bun", "run", "db:migrate"], env);
  await run(["bun", "run", "db:migrate"], env);
  await run(["bun", "scripts/seed.ts"], env);
  await run(["bun", "scripts/seed.ts"], env);

  if (selected("integration")) await integration(env);
  else
    await run(["bun", "scripts/owner.ts", "create", "owner@example.test"], env);

  if (selected("smoke") || selected("e2e")) {
    if (!reuseBuild) await build(env);
    await startServer(env);
  }
  if (selected("smoke")) await smoke(env, bookie.origin);
  if (selected("e2e")) await e2e(env);
} catch (error) {
  console.error(
    error instanceof Error ? error.message : "Server checks failed.",
  );
  process.exitCode = 1;
} finally {
  if (server) {
    server.kill("SIGTERM");
    await server.exited;
  }
  bookie?.stop();
  await run(["bun", script, "down", directory]);
  await rm(directory, { recursive: true, force: true });
}
