import { cp, mkdtemp, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { startBookieStub } from "../tests/support/bookie-stub";

const stages = ["integration", "smoke", "e2e"] as const;
type Stage = (typeof stages)[number];

const usage = `Usage: bun scripts/test-server.ts [${stages.join("|")}]... [--reuse-build] [--shard=1/2|--shard=2/2]`;
const args = process.argv.slice(2);
// Skips `next build`, for repeated runs while only tests change.
const reuseBuild = args.includes("--reuse-build");
const shards = args.filter((arg) => arg.startsWith("--shard="));
const shard = shards[0];
const named = args.filter(
  (arg) => arg !== "--reuse-build" && !arg.startsWith("--shard="),
);
if (
  !named.every((arg) => (stages as readonly string[]).includes(arg)) ||
  shards.length > 1 ||
  (shard &&
    (!/^--shard=[12]\/2$/.test(shard) ||
      named.length !== 1 ||
      named[0] !== "e2e"))
)
  throw new Error(usage);

function selected(stage: Stage) {
  return !named.length || named.includes(stage);
}

const script = join(process.cwd(), "scripts/local-db.ts");
const buildDirectory = ".next-build";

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

/**
 * A database, storage and Bookie stub of its own, and the server that uses them. A server writes its
 * cache beside the pages it serves, so every site also gets a copy of the build.
 */
async function openSite(name: string) {
  const distDirectory = `${buildDirectory}-${name}`;
  const directory = await mkdtemp(join(tmpdir(), "choir-server-test-"));
  let server: ReturnType<typeof Bun.spawn> | undefined;
  let bookie: Awaited<ReturnType<typeof startBookieStub>> | undefined;

  async function stop() {
    server?.kill("SIGTERM");
    await server?.exited;
  }

  async function close() {
    await stop();
    bookie?.stop();
    await run(["bun", script, "down", directory]);
    await rm(directory, { recursive: true, force: true });
    await rm(distDirectory, { recursive: true, force: true });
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
    bookie = await startBookieStub(new URL(local.APP_ORIGIN).origin);
    const env: NodeJS.ProcessEnv = {
      ...process.env,
      ...local,
      EXPOSE_TESTING_API: "1",
      NEXT_DIST_DIR: distDirectory,
      HUB_ISSUER: "https://hub.example.test/api/auth",
      OIDC_CLIENT_ID: "disposable-test-client",
      OIDC_CLIENT_SECRET: "disposable-test-secret",
      BOOKIE_URL: bookie.origin,
      CHOIR_TEST_REVALIDATION_ISSUER: bookie.issuer,
    };
    await run(["bun", "run", "db:migrate"], env);
    await run(["bun", "run", "db:migrate"], env);
    await run(["bun", "scripts/seed.ts"], env);
    await run(["bun", "scripts/seed.ts"], env);

    async function start() {
      server = Bun.spawn(
        [
          "bun",
          "node_modules/next/dist/bin/next",
          "start",
          "--hostname",
          "127.0.0.1",
        ],
        {
          env: {
            ...env,
            NODE_ENV: "production",
            CHOIR_DISPOSABLE_RUNTIME: "true",
          },
          stdout: "inherit",
          stderr: "inherit",
        },
      );
      for (let attempt = 0; attempt < 80; attempt++) {
        if (server.exitCode !== null)
          throw new Error("Production server exited before readiness.");
        try {
          if ((await fetch(env.APP_ORIGIN!)).ok) return;
        } catch {}
        await Bun.sleep(250);
      }
      throw new Error("Production server did not become ready.");
    }

    return {
      env,
      bookieOrigin: bookie.origin,
      async install(built: Promise<void>) {
        await built;
        await rm(distDirectory, { recursive: true, force: true });
        await cp(buildDirectory, distDirectory, { recursive: true });
      },
      start,
      stop,
      async restart() {
        await stop();
        await start();
      },
      close,
    };
  } catch (error) {
    await close();
    throw error;
  }
}
type Site = Awaited<ReturnType<typeof openSite>>;

function createOwner(site: Site) {
  return run(
    ["bun", "scripts/owner.ts", "create", "owner@example.test"],
    site.env,
  );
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
async function build() {
  await run(["bun", "run", "build"], {
    ...process.env,
    NEXT_DIST_DIR: buildDirectory,
    EXPOSE_TESTING_API: "1",
    NODE_ENV: "production",
    DATABASE_URL: "",
    BOOKIE_URL: "",
    ENVIRONMENT: "",
    APP_ORIGIN: "",
    APP_VERSION: "",
    PORT: "",
  });
}

/** The production server over HTTP: boundaries, public pages and a Bookie outage. */
async function smoke(site: Site) {
  const { env, bookieOrigin } = site;
  await site.start();
  await testFiles(
    ["choir-boundary", "faqs-boundary", "front-page-boundary"],
    env,
  );
  await site.restart();
  await testFiles(
    [
      "auth-boundary",
      "browser-errors-boundary",
      "ops-boundary",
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
  await site.stop();
  await rm(join(env.NEXT_DIST_DIR!, "cache"), { recursive: true, force: true });
  await site.start();
  await testFiles(["bookie-outage"], env);

  // Restart the same application/database and verify the public pages again.
  await site.restart();
  await run(["bun", "run", "check:server"], env);
}

/** One project's Playwright journeys. */
async function journeys(site: Site, project: string) {
  // Recovery tests publish altered fixtures. Run them after the regular ones.
  const recoverySpec = "publication-recovery\\.spec\\.ts";
  for (const [part, filter] of [
    ["regular", "--grep-invert"],
    ["recovery", "--grep"],
  ]) {
    await site.restart();
    await run(
      [
        "node",
        "node_modules/@playwright/test/cli.js",
        "test",
        "--max-failures=1",
        `--project=${project}`,
        // Playwright empties this directory when it starts.
        `--output=test-results/${project}-${part}`,
        filter,
        recoverySpec,
        ...(shard ? [shard] : []),
      ],
      { ...site.env, TEST_EXTERNAL_SERVER: "1" },
    );
  }
}

/** Desktop and mobile side by side. They change the content, so each has a site of its own. */
async function e2e(built: Promise<void>) {
  const projects = ["desktop", "mobile"];
  const results = await Promise.allSettled(
    projects.map(async (project) => {
      const site = await openSite(project);
      try {
        await createOwner(site);
        await site.install(built);
        await journeys(site, project);
      } finally {
        await site.close();
      }
    }),
  );
  const failures = results.flatMap((result, at) =>
    result.status === "rejected" ? [`${projects[at]}: ${result.reason}`] : [],
  );
  if (failures.length)
    throw new Error(`Browser tests failed.\n${failures.join("\n")}`);
}

try {
  const needsBuild = selected("smoke") || selected("e2e");
  // Compiles while the databases start and the integration tests run.
  const built = needsBuild && !reuseBuild ? build() : Promise.resolve();
  // Whoever awaits the build reports its failure.
  built.catch(() => {});

  if (selected("integration") || selected("smoke")) {
    const site = await openSite("integration");
    try {
      if (selected("integration")) await integration(site.env);
      else await createOwner(site);
      if (selected("smoke")) {
        await site.install(built);
        await smoke(site);
      }
    } finally {
      await site.close();
    }
  }
  if (selected("e2e")) await e2e(built);
} catch (error) {
  console.error(
    error instanceof Error ? error.message : "Server checks failed.",
  );
  process.exitCode = 1;
}
