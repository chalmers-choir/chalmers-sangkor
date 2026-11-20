// Explicit local-only fixture launcher; production application code has no fixture switch.
import { readFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";

const [action = "dev", localDirectory = ".local"] = process.argv.slice(2);
if (!["dev", "seed"].includes(action))
  throw new Error(
    "Usage: bun scripts/local-media.ts dev|seed [local-db-directory]",
  );

const local = Object.fromEntries(
  (await readFile(join(localDirectory, "runtime.env"), "utf8"))
    .trim()
    .split("\n")
    .map((line) => {
      const at = line.indexOf("=");
      return [line.slice(0, at), line.slice(at + 1)];
    }),
);
if (
  local.CHOIR_DISPOSABLE_DATABASE !== "true" ||
  new URL(local.DATABASE_URL).hostname !== "127.0.0.1"
)
  throw new Error("Use a disposable local database.");

// A stable directory belongs to this local database for cross-process seed/dev persistence.
const state = JSON.parse(
  await readFile(join(localDirectory, "state.json"), "utf8"),
);

const directory = join(tmpdir(), `choir-media-${state.token}`);
const preload = join(process.cwd(), "tests/support/blob-preload.cjs");

const env = {
  ...process.env,
  ...local,
  TEST_BLOB_DIRECTORY: directory,
  BLOB_READ_WRITE_TOKEN: "vercel_blob_rw_disposable_000000000000000000000000",
  NODE_OPTIONS: `--require=${preload}`,
  VERCEL_BLOB_CALLBACK_URL: local.SITE_URL,
};

const args =
  action === "seed"
    ? ["bun", "--preload", preload, "scripts/seed.ts"]
    : [
        "node",
        "--require",
        preload,
        "node_modules/next/dist/bin/next",
        "dev",
        "--hostname",
        "127.0.0.1",
      ];
console.log(
  "Local media fixtures selected: storage responses are simulated; hosted uploads are unverified.",
);

const child = Bun.spawn(args, {
  env,
  stdin: "inherit",
  stdout: "inherit",
  stderr: "inherit",
});
for (const signal of ["SIGINT", "SIGTERM"] as const)
  process.on(signal, () => child.kill(signal));
process.exitCode = await child.exited;
