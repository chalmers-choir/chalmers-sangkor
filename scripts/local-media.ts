// Runs the seed or `next dev` against the disposable database and Garage storage from `local:up`.
import { readFile } from "node:fs/promises";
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

const env = { ...process.env, ...local, NODE_ENV: "development" };

const args =
  action === "seed"
    ? ["bun", "scripts/seed.ts"]
    : [
        "bun",
        "--bun",
        "node_modules/next/dist/bin/next",
        "dev",
        "--hostname",
        "127.0.0.1",
      ];

const child = Bun.spawn(args, {
  env,
  stdin: "inherit",
  stdout: "pipe",
  stderr: "inherit",
});
const prettyLogs = [
  "node_modules/.bin/pino-pretty",
  "--colorize",
  "--singleLine",
  "--ignore",
  "service,version,environment",
];
Bun.spawn(prettyLogs, {
  stdin: child.stdout,
  stdout: "inherit",
  stderr: "inherit",
});
for (const signal of ["SIGINT", "SIGTERM"] as const)
  process.on(signal, () => child.kill(signal));
process.exitCode = await child.exited;
