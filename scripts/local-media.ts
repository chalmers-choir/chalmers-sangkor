// Local media uses the same private filesystem storage as production, isolated per database.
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
const env = {
  ...process.env,
  ...local,
  MEDIA_DIRECTORY: directory,
};
const args =
  action === "seed"
    ? ["bun", "scripts/seed.ts"]
    : [
        "node",
        "node_modules/next/dist/bin/next",
        "dev",
        "--hostname",
        "127.0.0.1",
      ];
console.log(
  "Private local media directory selected; this uses the production storage adapter.",
);
const issuer =
  action === "dev"
    ? Bun.spawn(["bun", "tests/oidc/issuer.ts"], {
        env,
        stdin: "ignore",
        stdout: "inherit",
        stderr: "inherit",
      })
    : undefined;
if (issuer) {
  let ready = false;
  for (let attempt = 0; attempt < 40; attempt++) {
    try {
      const response = await fetch(
        `${local.OIDC_ISSUER}/.well-known/openid-configuration`,
      );
      if (response.ok) {
        ready = true;
        break;
      }
    } catch {}
    await Bun.sleep(100);
  }
  if (!ready) {
    issuer.kill("SIGTERM");
    throw new Error("Local OIDC issuer did not become ready.");
  }
}
const child = Bun.spawn(args, {
  env,
  stdin: "inherit",
  stdout: "inherit",
  stderr: "inherit",
});
for (const signal of ["SIGINT", "SIGTERM"] as const)
  process.on(signal, () => {
    child.kill(signal);
    issuer?.kill(signal);
  });
try {
  process.exitCode = await child.exited;
} finally {
  issuer?.kill("SIGTERM");
  if (issuer) await issuer.exited;
}
