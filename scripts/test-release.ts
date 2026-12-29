import assert from "node:assert/strict";
import { mkdtemp, rm, readFile } from "node:fs/promises";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { $ } from "bun";

import { originalFrontPage } from "../src/features/front-page/seed";
import { defaultBanner } from "../src/features/banner/contract";
import { newAnnouncement } from "../src/features/announcements/contract";
import { contentActions } from "../tests/support/content-actions";

const image = process.argv[2];
assert(image, "Usage: bun scripts/test-release.ts <local image>");
const digest = (
  await $`docker image inspect --format {{.Id}} ${image}`.text()
).trim();
const network = "choir-release-" + crypto.randomUUID();
const password = crypto.randomUUID();
const containers: string[] = [];

async function start(...args: string[]) {
  const id = (
    await $`docker run -d --network ${network} ${args}`.text()
  ).trim();
  containers.push(id);
  return id;
}

async function waitFor(check: () => Promise<boolean>, id: string) {
  for (let attempt = 0; attempt < 300; attempt++) {
    if (await check()) return;
    if (
      attempt % 10 === 0 &&
      (
        await $`docker inspect --format {{.State.Running}} ${id}`.text()
      ).trim() !== "true"
    )
      break;
    await Bun.sleep(100);
  }
  await $`docker logs --tail 20 ${id}`;
  throw new Error("Container did not become ready");
}

async function stack(db: string, name: string, environment: string) {
  const url = `DATABASE_URL=postgres://postgres:${password}@db/${name}`;
  await $`docker exec ${db} createdb -U postgres ${name}`;
  await $`docker run --rm --network ${network} -e ${url} ${digest} bun run db:migrate`.quiet();

  const units = [
    [
      "banner:shared",
      "banner",
      { ...defaultBanner, enabled: true, text: "banner-" + name },
    ],
    [
      "front-page:home",
      "front-page",
      {
        ...originalFrontPage,
        description: "home-" + name,
        image: "/images/choir-outdoors.webp",
      },
    ],
    [
      "announcement:test",
      "announcement",
      {
        ...newAnnouncement("news-" + name, "test-page"),
        summary: "summary-" + name,
        body: "Body",
      },
    ],
  ] as const;
  for (const [id, kind, content] of units) {
    const data = JSON.stringify(content);
    const sql = `INSERT INTO publication_unit (id,kind,working,current,paths,published_at)
      VALUES ('${id}','${kind}',$json$${data}$json$,$json$${data}$json$,'[]',now())`;
    await $`docker exec ${db} psql -U postgres -d ${name} -v ON_ERROR_STOP=1 -c ${sql}`.quiet();
  }

  const storageHost =
    (environment === "staging" ? "staging-" : "") + "s3.chalmerssangkor.se";
  const siteHost =
    (environment === "staging" ? "staging." : "") + "chalmerssangkor.se";
  const started = performance.now();
  const app = await start(
    "--memory=1g",
    "--memory-swap=1g",
    "-p",
    "127.0.0.1::3000",
    "-e",
    url,
    "-e",
    "APP_ORIGIN=https://" + siteHost,
    "--add-host",
    siteHost + ":127.0.0.1",
    "-e",
    "COOKIE_SECRET=" + crypto.randomUUID() + crypto.randomUUID(),
    "-e",
    "ENVIRONMENT=" + environment,
    // The fixture uses a static hero. Startup validates storage settings,
    // but this test never needs a real bucket or credentials.
    "-e",
    "S3_ENDPOINT=https://" + storageHost,
    "--add-host",
    storageHost + ":127.0.0.1",
    "-e",
    "S3_REGION=garage",
    "-e",
    "S3_BUCKET=chalmers-sangkor",
    "-e",
    "S3_ACCESS_KEY_ID=test",
    "-e",
    "S3_SECRET_ACCESS_KEY=test",
    "-e",
    "NEXT_PUBLIC_POSTHOG_KEY=key-" + name,
    "-e",
    "NEXT_PUBLIC_POSTHOG_HOST=https://analytics.example.test",
    digest,
  );
  const origin =
    "http://" + (await $`docker port ${app} 3000/tcp`.text()).trim();
  await waitFor(
    () =>
      fetch(origin + "/api/health/")
        .then((r) => r.ok)
        .catch(() => false),
    app,
  );
  const ready = performance.now() - started;
  const peak = await $`docker exec ${app} cat /sys/fs/cgroup/memory.peak`
    .quiet()
    .nothrow();
  const memory =
    peak.exitCode === 0
      ? (Number(peak.text()) / 1024 / 1024).toFixed() + " MiB"
      : "unavailable";
  console.log(`${name}: health ${ready.toFixed()} ms, startup peak ${memory}`);
  assert.doesNotMatch(
    await $`docker logs ${app}`.text(),
    /Creating an optimized production build/,
  );
  return { origin, app, siteOrigin: "https://" + siteHost };
}

/** Everything but production says that it is a test, and stays out of search engines. */
async function verifyEnvironment(origin: string, staging: boolean) {
  for (const path of ["/", "/konserter/", "/om-oss/manskorens-historia/"]) {
    const page = await fetch(origin + path);
    assert.equal(page.status, 200, path);
    const html = await page.text();
    assert.equal(html.includes(">STG<"), staging, path);
    assert.equal(html.includes("Det här är en testsida"), staging, path);
    assert.equal(
      page.headers.get("x-robots-tag"),
      staging ? "noindex, nofollow" : null,
      path,
    );
  }
}

/** The stacks have no choirs, about page or recruitment yet. */
async function verifyUnpublishedPages(origin: string) {
  for (const path of ["/om-oss/", "/om-oss/damkoren/", "/sok-till-koren/"]) {
    const page = await fetch(origin + path);
    assert.equal(page.status, 200, path);
    assert.match(await page.text(), /<h1/, path);
  }
}

async function verifyPublication(
  {
    app,
    origin,
    siteOrigin,
  }: { app: string; origin: string; siteOrigin: string },
  other: string,
) {
  const email = "owner@example.test";
  await $`docker exec ${app} bun scripts/owner.ts create ${email}`.quiet();
  const output =
    await $`docker exec ${app} bun scripts/owner.ts sign-in-code ${email}`.text();
  const code = /Sign-in code: (\S+)/.exec(output)?.[1];
  assert(code);
  const base = siteOrigin;
  const login = await fetch(origin + "/api/admin/sign-in/", {
    method: "POST",
    headers: { Origin: base, "Content-Type": "application/json" },
    body: JSON.stringify({ code }),
  });
  assert.equal(login.status, 200);
  const owner = contentActions({
    base: origin,
    cookie: login.headers.getSetCookie()[0].split(";")[0],
    manifest:
      await $`docker exec ${app} cat .next/server/server-reference-manifest.json`.text(),
  });
  const slug = "release-check";
  const created = await owner.createAnnouncement({
    title: "First title",
    slug,
  });
  assert.equal(created.status, 200);
  const unit = `announcements/${(await created.json()).id}` as const;

  async function edit(operation: string, title?: string) {
    const state = await (await owner.read(unit)).json();
    const content = title
      ? { ...state.working, title, body: "Published text" }
      : undefined;
    const result = await owner.write(unit, {
      operation,
      expected: state.version,
      content,
    });
    assert.equal(result.status, 200, operation);
  }

  async function verify(title?: string) {
    const page = await fetch(origin + "/" + slug + "/");
    assert.equal(page.status, title ? 200 : 404);
    const home = await (await fetch(origin + "/")).text();
    assert.equal(home.includes("/" + slug + "/"), !!title);
    if (title) {
      assert((await page.text()).includes("<title>" + title));
      assert(home.includes(title));
    }
    assert.equal((await fetch(other + "/" + slug + "/")).status, 404);
    assert(
      !(await (await fetch(other + "/")).text()).includes("/" + slug + "/"),
    );
  }

  await edit("save", "First title");
  await verify();
  await edit("publish");
  await verify("First title");
  await edit("save", "Second title");
  await verify("First title");
  await edit("publish");
  await verify("Second title");
  await edit("hide");
  await verify();
  console.log("Publication and cache isolation verified.");
}

await $`docker network create ${network}`.quiet();
try {
  const db = await start(
    "--network-alias",
    "db",
    "-e",
    "POSTGRES_PASSWORD=" + password,
    "postgres:17-alpine",
  );
  await waitFor(
    async () =>
      (
        await $`docker exec ${db} pg_isready -h 127.0.0.1 -U postgres`
          .quiet()
          .nothrow()
      ).exitCode === 0,
    db,
  );
  const a = await stack(db, "stage", "staging");
  const b = await stack(db, "prod", "production");
  for (let visit = 0; visit < 2; visit++) {
    for (const [origin, name, other] of [
      [a.origin, "stage", "prod"],
      [b.origin, "prod", "stage"],
    ]) {
      const startTime = performance.now();
      const home = await (await fetch(origin + "/")).text();
      console.log(
        `${name}: homepage ${(performance.now() - startTime).toFixed()} ms`,
      );
      for (const prefix of ["banner", "home", "news", "key"]) {
        assert(
          home.includes(prefix + "-" + name),
          prefix + " missing for " + name,
        );
        assert(!home.includes(prefix + "-" + other));
      }
      const page = await (await fetch(origin + "/test-page/")).text();
      assert(page.includes("<title>news-" + name));
      assert(
        page.includes('name="description" content="summary-' + name + '"'),
      );
      assert(!page.includes("news-" + other));
    }
  }
  await verifyEnvironment(a.origin, true);
  await verifyEnvironment(b.origin, false);
  await verifyUnpublishedPages(a.origin);
  await verifyPublication(a, b.origin);
} finally {
  for (const id of containers.reverse())
    await $`docker rm -fv ${id}`.quiet().nothrow();
  await $`docker network rm ${network}`.quiet();
}

// Reuse the same image with disposable loopback services on the Linux CI runner.
// Use the fixture's random port and bind only to loopback.
const directory = await mkdtemp(join(tmpdir(), "choir-release-media-"));
const file = join(directory, "runtime.env");
let mediaApp = "";
try {
  await $`bun scripts/local-db.ts up ${directory}`;
  const config = Object.fromEntries(
    (await readFile(file, "utf8"))
      .trim()
      .split("\n")
      .map((line) => line.split("=")),
  );
  const origin = new URL(config.APP_ORIGIN);
  assert.equal(origin.hostname, "127.0.0.1");
  assert.equal(new URL(config.S3_ENDPOINT).hostname, "127.0.0.1");
  assert.equal(new URL(config.DATABASE_URL).hostname, "127.0.0.1");
  await $`docker run --rm --network host --env-file ${file} ${digest} bun run db:migrate`.quiet();
  await $`docker run --rm --network host --env-file ${file} ${digest} bun scripts/owner.ts create owner@example.test`.quiet();
  mediaApp = (
    await $`docker run -d --network host --memory=1g --memory-swap=1g --env-file ${file} -e HOSTNAME=127.0.0.1 -e ENVIRONMENT=test -e CHOIR_DISPOSABLE_RUNTIME=true ${digest}`.text()
  ).trim();
  await waitFor(
    () =>
      fetch(origin.origin + "/api/health/")
        .then((r) => r.ok)
        .catch(() => false),
    mediaApp,
  );
  await $`bun --env-file=${file} test --timeout 60000 -t "above 10 MiB" tests/integration/media-boundary.test.ts`.env(
    { ...process.env, ...config },
  );
  const peak = await $`docker exec ${mediaApp} cat /sys/fs/cgroup/memory.peak`
    .quiet()
    .nothrow();
  if (!peak.exitCode)
    console.log("Media peak MiB", Math.ceil(Number(peak.text()) / 1048576));
} finally {
  if (mediaApp) await $`docker rm -fv ${mediaApp}`.quiet().nothrow();
  await $`bun scripts/local-db.ts down ${directory}`;
  await rm(directory, { recursive: true, force: true });
}
