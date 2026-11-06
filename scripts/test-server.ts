import { mkdtemp, readFile, rm, mkdir } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";

const directory = await mkdtemp(join(tmpdir(), "choir-server-test-"));
const script = join(process.cwd(), "scripts/local-db.ts");
let server: ReturnType<typeof Bun.spawn> | undefined;
let oidcIssuer: ReturnType<typeof Bun.spawn> | undefined;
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
async function startServer(env: NodeJS.ProcessEnv, base = env.WEBSITE_URL!) {
  server = Bun.spawn(
    [
      "node",
      "--require",
      "./tests/media/blob-preload.cjs",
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
      if ((await fetch(base)).ok) {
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
  const env: NodeJS.ProcessEnv = {
    ...process.env,
    ...local,
    EXPOSE_TESTING_API: "1",
    NEXT_DIST_DIR: ".next-build",
    NODE_OPTIONS: `--require=${join(process.cwd(), "tests/media/blob-preload.cjs")}`,
    TEST_BLOB_DIRECTORY: join(directory, "blobs"),
    BLOB_READ_WRITE_TOKEN: "vercel_blob_rw_disposable_000000000000000000000000",
    VERCEL_BLOB_CALLBACK_URL: local.WEBSITE_URL,
  };
  oidcIssuer = Bun.spawn(["bun", "tests/oidc/issuer.ts"], {
    env,
    stdin: "ignore",
    stdout: "inherit",
    stderr: "inherit",
  });
  let issuerReady = false;
  for (let attempt = 0; attempt < 40; attempt++) {
    try {
      const response = await fetch(
        `${env.OIDC_ISSUER}/.well-known/openid-configuration`,
      );
      if (response.ok) {
        issuerReady = true;
        break;
      }
    } catch {}
    await Bun.sleep(100);
  }
  if (!issuerReady) throw new Error("Controlled OIDC issuer did not start.");
  await run(["bun", "run", "db:migrate"], env);
  await run(["bun", "run", "db:migrate"], env);
  await run(
    ["bun", "--preload", "./tests/media/blob-preload.cjs", "scripts/seed.ts"],
    env,
  );
  await run(
    ["bun", "--preload", "./tests/media/blob-preload.cjs", "scripts/seed.ts"],
    env,
  );
  await run(
    [
      "bun",
      "test",
      "--preload",
      "./tests/media/blob-preload.cjs",
      "tests/integration/owner-command.test.ts",
      "tests/integration/publication.test.ts",
      "tests/integration/concert-collection.test.ts",
      "tests/integration/contacts-contract.test.ts",
      "tests/integration/front-page-contract.test.ts",
      "tests/integration/recruitment-contract.test.ts",
      "tests/integration/media.test.ts",
      "tests/integration/media-lifecycle.test.ts",
      "tests/integration/media-import.test.ts",
    ],
    env,
  );
  // Content builds and public delivery must work without authentication setup.
  const publicEnv = { ...env };
  // Empty values also prevent Next.js from loading local .env credentials.
  publicEnv.WEBSITE_URL = "";
  publicEnv.OIDC_ISSUER = "";
  publicEnv.OIDC_CLIENT_ID = "";
  publicEnv.OIDC_CLIENT_SECRET = "";
  publicEnv.OIDC_REDIRECT_URI = "";
  publicEnv.WEBSITE_SESSION_SECRET = "";
  await run(["bun", "run", "build"], publicEnv);
  await startServer(publicEnv, env.WEBSITE_URL!);
  await run(
    ["bun", "test", "tests/integration/public-content-boundary.test.ts"],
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
      "./tests/media/blob-preload.cjs",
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
      "./tests/media/blob-preload.cjs",
      "tests/integration/auth-boundary.test.ts",
      "tests/integration/concert-boundary.test.ts",
      "tests/integration/media-boundary.test.ts",
      "tests/integration/recruitment-boundary.test.ts",
      "tests/integration/contacts-boundary.test.ts",
    ],
    env,
  );
  // Authentication boundary tests deliberately exhaust many login attempts.
  // Restart the same application/database before browser workflows, keeping
  // production rate limits intact and checking persistence across processes.
  server!.kill("SIGTERM");
  await server!.exited;
  await startServer(env);
  await run(["bun", "run", "check:server"], env);
  // Isolate project login rate limits while keeping the same durable fixtures.
  for (const project of ["desktop", "mobile"]) {
    if (project === "mobile") {
      server!.kill("SIGTERM");
      await server!.exited;
      await startServer(env);
    }
    await run(
      [
        "node",
        "node_modules/@playwright/test/cli.js",
        "test",
        "--max-failures=1",
        `--project=${project}`,
      ],
      { ...env, TEST_EXTERNAL_SERVER: "1" },
    );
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
  if (oidcIssuer) {
    oidcIssuer.kill("SIGTERM");
    await oidcIssuer.exited;
  }
  await run(["bun", script, "down", directory]);
  await rm(directory, { recursive: true, force: true });
}
