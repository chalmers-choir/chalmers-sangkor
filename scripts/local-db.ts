import { randomBytes, randomUUID } from "node:crypto";
import { mkdir, open, readFile, rm, writeFile } from "node:fs/promises";
import { createServer } from "node:net";
import { resolve, join } from "node:path";
import { PutBucketCorsCommand, S3Client } from "@aws-sdk/client-s3";

// The site's own port among the CSK apps, so that they can run side by side. Other directories, which
// tests use, get a free port.
const developmentDirectory = ".local";
const developmentPort = 3001;

const [action, directory = developmentDirectory] = process.argv.slice(2);
const root = resolve(directory);
const stateFile = join(root, "state.json");
const label = "se.chalmers.sangkor.disposable";

type State = {
  container: string;
  /** Garage, the same S3-compatible server production uses (csk-infra ADR 1). */
  storageContainer: string;
  token: string;
  databasePort: number;
  appPort: number;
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
  for (const container of [state.container, state.storageContainer]) {
    if (!/^choir-disposable-(storage-)?[a-f0-9-]+$/.test(container ?? ""))
      throw new Error("Refusing unrecognized container.");
    const token = await docker(
      "inspect",
      "--format",
      `{{index .Config.Labels "${label}"}}`,
      container,
    );
    if (token !== state.token)
      throw new Error("Refusing cleanup: resource ownership does not match.");
  }
}

async function isRunning(state: State) {
  const running = (
    await docker(
      "ps",
      "--filter",
      `label=${label}=${state.token}`,
      "--format",
      "{{.Names}}",
    )
  ).split("\n");
  return (
    running.includes(state.container) &&
    running.includes(state.storageContainer)
  );
}

async function remove(state: State) {
  await verify(state);
  await docker("rm", "--force", state.container, state.storageContainer);
  await rm(stateFile);
  await rm(join(root, "garage.toml"), { force: true });
  await rm(join(root, "runtime.env"), { force: true });
}

const garageImage = "dxflrs/garage:v2.6.0";

// One Garage node with a bucket and key for the site, CORS for the local origin.
async function startStorage(container: string, token: string, origin: string) {
  const rpcSecret = randomBytes(32).toString("hex");
  const config = join(root, "garage.toml");
  await writeFile(
    config,
    [
      'metadata_dir = "/var/lib/garage/meta"',
      'data_dir = "/var/lib/garage/data"',
      'db_engine = "lmdb"',
      "replication_factor = 1",
      'rpc_bind_addr = "0.0.0.0:3901"',
      'rpc_public_addr = "127.0.0.1:3901"',
      `rpc_secret = "${rpcSecret}"`,
      "[s3_api]",
      's3_region = "garage"',
      'api_bind_addr = "0.0.0.0:3900"',
      "",
    ].join("\n"),
    { mode: 0o600 },
  );
  await docker(
    "run",
    "--detach",
    "--name",
    container,
    "--label",
    `${label}=${token}`,
    "--publish",
    "127.0.0.1::3900",
    "--mount",
    `type=bind,source=${config},destination=/etc/garage.toml,readonly`,
    "--mount",
    "type=tmpfs,destination=/var/lib/garage",
    garageImage,
  );
  const garage = (...args: string[]) =>
    docker("exec", container, "/garage", ...args);
  let node = "";
  for (let attempt = 0; attempt < 40 && !node; attempt++) {
    try {
      node = (await garage("node", "id", "-q")).split("@")[0];
    } catch {
      await Bun.sleep(250);
    }
  }
  if (!node) throw new Error("Disposable Garage did not become ready.");
  await garage("layout", "assign", "-z", "dc1", "-c", "1G", node);
  await garage("layout", "apply", "--version", "1");
  const bucket = "chalmers-sangkor";
  const keyId = "GK" + randomBytes(12).toString("hex");
  const secret = randomBytes(32).toString("hex");
  await garage("bucket", "create", bucket);
  await garage("key", "import", "--yes", "-n", bucket, keyId, secret);
  // Owner, unlike production, so this script can set CORS for the local origin.
  await garage(
    "bucket",
    "allow",
    "--read",
    "--write",
    "--owner",
    bucket,
    "--key",
    keyId,
  );
  const port = Number(
    (await docker("port", container, "3900/tcp")).split(":").at(-1),
  );
  const endpoint = `http://127.0.0.1:${port}`;
  await new S3Client({
    endpoint,
    region: "garage",
    forcePathStyle: true,
    credentials: { accessKeyId: keyId, secretAccessKey: secret },
  }).send(
    new PutBucketCorsCommand({
      Bucket: bucket,
      CORSConfiguration: {
        CORSRules: [
          {
            AllowedOrigins: [origin],
            AllowedMethods: ["GET", "PUT", "HEAD"],
            AllowedHeaders: ["*"],
            ExposeHeaders: ["ETag"],
            MaxAgeSeconds: 3600,
          },
        ],
      },
    }),
  );
  return `S3_ENDPOINT=${endpoint}\nS3_REGION=garage\nS3_BUCKET=${bucket}\nS3_ACCESS_KEY_ID=${keyId}\nS3_SECRET_ACCESS_KEY=${secret}\n`;
}

let operationLock: Awaited<ReturnType<typeof open>> | undefined;
try {
  await mkdir(root, { recursive: true, mode: 0o700 });
  operationLock = await open(join(root, "operation.lock"), "wx", 0o600);
  const state = await readState();
  if (action === "up" && state && (await isRunning(state))) {
    console.log(`Already running; application port ${state.appPort}.`);
  } else if (action === "up") {
    // Stopped containers have lost their data, which was in memory, and their ports.
    if (state) await remove(state);
    const lock = await Bun.file(join(root, "runtime.env")).exists();
    if (lock) throw new Error("Refusing to overwrite existing runtime.env.");
    const container = `choir-disposable-${randomUUID()}`;
    const storageContainer = `choir-disposable-storage-${randomUUID()}`;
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
      "type=tmpfs,destination=/var/lib/postgresql/data",
      "--env",
      "POSTGRES_DB=choir",
      "--env",
      "POSTGRES_USER=choir",
      "--env",
      `POSTGRES_PASSWORD=${password}`,
      "postgres:17-alpine",
    );
    try {
      const mapping = await docker("port", container, "5432/tcp");
      const databasePort = Number(mapping.split(":").at(-1));
      const appPort =
        directory === developmentDirectory ? developmentPort : await freePort();
      const next = {
        container,
        storageContainer,
        token,
        databasePort,
        appPort,
      };
      await writeFile(stateFile, JSON.stringify(next), {
        mode: 0o600,
        flag: "wx",
      });
      await writeFile(
        join(root, "runtime.env"),
        `CHOIR_DISPOSABLE_DATABASE=true\nDATABASE_URL=postgres://choir:${password}@127.0.0.1:${databasePort}/choir\nCHOIR_DEV_SIGN_IN=true\nAPP_ORIGIN=http://127.0.0.1:${appPort}\nPORT=${appPort}\n` +
          (await startStorage(
            storageContainer,
            token,
            `http://127.0.0.1:${appPort}`,
          )),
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
        `Disposable PostgreSQL ready on ${databasePort}, with Garage storage; application port ${appPort}. Environment: ${join(root, "runtime.env")}`,
      );
    } catch (error) {
      await docker("rm", "--force", container, storageContainer).catch(
        () => {},
      );
      await rm(join(root, "garage.toml"), { force: true });
      await rm(stateFile, { force: true });
      await rm(join(root, "runtime.env"), { force: true });
      throw error;
    }
  } else if (action === "down") {
    if (state) {
      await remove(state);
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
