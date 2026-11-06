import { randomBytes, randomUUID } from "node:crypto";
import { mkdir, open, readFile, rm, writeFile } from "node:fs/promises";
import { createServer } from "node:net";
import { resolve, join } from "node:path";

const [action, directory = ".local"] = process.argv.slice(2);
const root = resolve(directory);
const stateFile = join(root, "state.json");
const label = "se.chalmers.sangkor.disposable";
type State = {
  container: string;
  token: string;
  databasePort: number;
  appPort: number;
  issuerPort: number;
};
async function docker(...args: string[]) {
  const child = Bun.spawn(["docker", ...args], {
    stdout: "pipe",
    stderr: "pipe",
  });
  const output = await new Response(child.stdout).text();
  if ((await child.exited) !== 0)
    throw new Error(
      "Docker command failed; check Docker is running. " +
        (await new Response(child.stderr).text()),
    );
  return output.trim();
}
async function readState(): Promise<State | null> {
  try {
    return JSON.parse(await readFile(stateFile, "utf8"));
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") return null;
    throw error;
  }
}
async function freePort() {
  const server = createServer();
  await new Promise<void>((done, reject) => {
    server.once("error", reject);
    server.listen(0, "127.0.0.1", done);
  });
  const port = (server.address() as { port: number }).port;
  await new Promise<void>((done, reject) =>
    server.close((error) => (error ? reject(error) : done())),
  );
  return port;
}
async function verify(state: State) {
  if (!/^choir-disposable-[a-f0-9-]+$/.test(state.container))
    throw new Error("Refusing unrecognized container.");
  const token = await docker(
    "inspect",
    "--format",
    `{{index .Config.Labels "${label}"}}`,
    state.container,
  );
  if (token !== state.token)
    throw new Error("Refusing cleanup: resource ownership does not match.");
}
let operationLock: Awaited<ReturnType<typeof open>> | undefined;
try {
  await mkdir(root, { recursive: true, mode: 0o700 });
  operationLock = await open(join(root, "operation.lock"), "wx", 0o600);
  const state = await readState();
  if (action === "up") {
    if (state)
      throw new Error(
        "Disposable database already exists; run local:down first.",
      );
    await mkdir(root, { recursive: true, mode: 0o700 });
    const lock = await Bun.file(join(root, "runtime.env")).exists();
    if (lock) throw new Error("Refusing to overwrite existing runtime.env.");
    const container = `choir-disposable-${randomUUID()}`;
    const token = randomUUID();
    const password = randomBytes(24).toString("hex");
    await docker(
      "run",
      "--detach",
      "--name",
      container,
      "--label",
      `${label}=${token}`,
      "--publish",
      "127.0.0.1::5432",
      "--mount",
      "type=tmpfs,destination=/var/lib/postgresql",
      "--env",
      "POSTGRES_DB=choir",
      "--env",
      "POSTGRES_USER=choir",
      "--env",
      `POSTGRES_PASSWORD=${password}`,
      "postgres:18-alpine",
    );
    try {
      const mapping = await docker("port", container, "5432/tcp");
      const databasePort = Number(mapping.split(":").at(-1));
      const appPort = await freePort();
      let issuerPort = await freePort();
      while (issuerPort === appPort) issuerPort = await freePort();
      const next = { container, token, databasePort, appPort, issuerPort };
      await writeFile(stateFile, JSON.stringify(next), {
        mode: 0o600,
        flag: "wx",
      });
      await writeFile(
        join(root, "runtime.env"),
        `CHOIR_DISPOSABLE_DATABASE=true\nDATABASE_URL=postgres://choir:${password}@127.0.0.1:${databasePort}/choir\nWEBSITE_SESSION_SECRET=${randomBytes(32).toString("hex")}\nWEBSITE_URL=http://127.0.0.1:${appPort}\nOIDC_ISSUER=http://127.0.0.1:${issuerPort}\nOIDC_ISSUER_PORT=${issuerPort}\nOIDC_CLIENT_ID=chalmers-sangkor-test\nOIDC_CLIENT_SECRET=disposable-test-client-secret\nOIDC_REDIRECT_URI=http://127.0.0.1:${appPort}/api/auth/callback/\nPORT=${appPort}\n`,
        { mode: 0o600, flag: "wx" },
      );
      let ready = false;
      for (let attempt = 0; attempt < 40; attempt++) {
        try {
          await docker(
            "exec",
            container,
            "pg_isready",
            "-U",
            "choir",
            "-d",
            "choir",
          );
          ready = true;
          break;
        } catch {
          await Bun.sleep(500);
        }
      }
      if (!ready)
        throw new Error("Disposable PostgreSQL did not become ready.");
      console.log(
        `Disposable PostgreSQL ready on ${databasePort}; application port ${appPort}. Environment: ${join(root, "runtime.env")}`,
      );
    } catch (error) {
      await docker("rm", "--force", container);
      await rm(stateFile, { force: true });
      await rm(join(root, "runtime.env"), { force: true });
      throw error;
    }
  } else if (action === "down") {
    if (state) {
      await verify(state);
      await docker("rm", "--force", state.container);
      await rm(stateFile);
      await rm(join(root, "runtime.env"), { force: true });
    }
    console.log(
      "Disposable resources removed; existing databases and volumes preserved.",
    );
  } else if (action === "status") {
    if (!state) throw new Error("No disposable database exists.");
    await verify(state);
    await docker(
      "exec",
      state.container,
      "pg_isready",
      "-U",
      "choir",
      "-d",
      "choir",
    );
    console.log("Disposable PostgreSQL is healthy.");
  } else
    throw new Error(
      "Usage: bun scripts/local-db.ts up|down|status [directory]",
    );
} catch (error) {
  console.error(
    error instanceof Error ? error.message : "Local database command failed.",
  );
  process.exitCode = 1;
} finally {
  if (operationLock) {
    await operationLock.close();
    await rm(join(root, "operation.lock"), { force: true });
  }
}
