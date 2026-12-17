import { mkdtemp, readFile, rm, mkdir } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { startBookieStub } from "../tests/support/bookie-stub";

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
      "--require",
      "./tests/support/blob-preload.cjs",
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
      if ((await fetch(env.SITE_URL!)).ok) {
        ready = true;
        break;
      }
    } catch {}
    await Bun.sleep(250);
  }
  if (!ready) throw new Error("Production server did not become ready.");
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
  await mkdir(join(directory, "blobs"));
  // A stand-in Bookie feed and CSK Hub issuer; the build already reads it.
  bookie = await startBookieStub(new URL(local.SITE_URL).origin);
  const env: NodeJS.ProcessEnv = {
    ...process.env,
    ...local,
    EXPOSE_TESTING_API: "1",
    NEXT_DIST_DIR: ".next-build",
    NODE_OPTIONS: `--require=${join(process.cwd(), "tests/support/blob-preload.cjs")}`,
    TEST_BLOB_DIRECTORY: join(directory, "blobs"),
    BLOB_READ_WRITE_TOKEN: "vercel_blob_rw_disposable_000000000000000000000000",
    VERCEL_BLOB_CALLBACK_URL: local.SITE_URL,
    OIDC_ISSUER: "https://hub.example.test/api/auth",
    OIDC_CLIENT_ID: "disposable-test-client",
    OIDC_CLIENT_SECRET: "disposable-test-secret",
    BOOKIE_URL: bookie.origin,
    REVALIDATION_TOKEN_ISSUER: bookie.issuer,
  };
  await run(["bun", "run", "db:migrate"], env);
  await run(["bun", "run", "db:migrate"], env);
  await run(
    ["bun", "--preload", "./tests/support/blob-preload.cjs", "scripts/seed.ts"],
    env,
  );
  await run(
    ["bun", "--preload", "./tests/support/blob-preload.cjs", "scripts/seed.ts"],
    env,
  );
  await run(
    [
      "bun",
      "test",
      "--preload",
      "./tests/support/blob-preload.cjs",
      "tests/integration/owner-command.test.ts",
      "tests/integration/publication.test.ts",
      "tests/integration/media.test.ts",
      "tests/integration/media-lifecycle.test.ts",
    ],
    env,
  );
  await run(["bun", "run", "build"], env);
  await startServer(env);
  await run(
    [
      "bun",
      "test",
      "--preload",
      "./tests/support/blob-preload.cjs",
      "tests/integration/choir-boundary.test.ts",
      "tests/integration/faqs-boundary.test.ts",
      "tests/integration/front-page-boundary.test.ts",
    ],
    env,
  );
  server!.kill("SIGTERM");
  await server!.exited;
  await startServer(env);
  await run(
    [
      "bun",
      "test",
      "--preload",
      "./tests/support/blob-preload.cjs",
      "tests/integration/auth-boundary.test.ts",
      "tests/integration/concert-boundary.test.ts",
      "tests/integration/bookie-concerts.test.ts",
      "tests/integration/media-boundary.test.ts",
      "tests/integration/recruitment-boundary.test.ts",
      "tests/integration/contacts-boundary.test.ts",
      "tests/integration/announcement-boundary.test.ts",
    ],
    env,
  );
  // Render the restored public pages while Next.js still has the in-memory
  // invalidations from fixture cleanup. The generated HTML survives a restart.
  await run(["bun", "run", "check:server"], env);
  // A cold instance while Bookie is down still shows the last Concerts.
  await fetch(`${bookie.origin}/__stub/feed`, {
    method: "PUT",
    body: JSON.stringify({ down: true }),
  });
  server!.kill("SIGTERM");
  await server!.exited;
  await startServer(env);
  await run(
    [
      "bun",
      "test",
      "--preload",
      "./tests/support/blob-preload.cjs",
      "tests/integration/bookie-outage.test.ts",
    ],
    env,
  );
  // Restart the same application/database and verify the public pages again.
  server!.kill("SIGTERM");
  await server!.exited;
  await startServer(env);
  await run(["bun", "run", "check:server"], env);
  // Recovery tests publish altered fixtures. Run them after both regular projects.
  const recoverySpec = "publication-recovery\\.spec\\.ts";
  for (const filter of ["--grep-invert", "--grep"]) {
    for (const project of ["desktop", "mobile"]) {
      server!.kill("SIGTERM");
      await server!.exited;
      await startServer(env);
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
