import { expect, test } from "bun:test";
import {
  CheckError,
  answers,
  checkReuseMs,
} from "@chalmers-choir/maintenance/checks";
import type { RemoteCommandAudit } from "@chalmers-choir/maintenance/commands";
import { diagnosticResult } from "@chalmers-choir/maintenance/diagnostics";
import { applicationRuntime } from "@chalmers-choir/runtime";
import { exportJWK, generateKeyPair, SignJWT, type JWTPayload } from "jose";

import { diagnosticReader } from "@/lib/ops/diagnostics";
import { createWebsiteFeatureRunner } from "@/lib/ops/feature-observations";
import { storageCleanupScope } from "@/lib/ops/maintenance";
import { createOpsReceiver, diagnosticsScope } from "@/lib/ops/receiver";

const origin = "https://staging.chalmerssangkor.se";
const issuer = "https://staging-portal.chalmerssangkor.se/api/auth";
const runtime = applicationRuntime("chalmers-sangkor", {
  NODE_ENV: "production",
  APP_ORIGIN: origin,
  ENVIRONMENT: "staging",
  APP_VERSION: "1.2.3",
});

const { privateKey, publicKey } = await generateKeyPair("RS256");
const jwk = { ...(await exportJWK(publicKey)), kid: "fixture", alg: "RS256" };
async function token(claims: JWTPayload = {}) {
  return new SignJWT({
    iss: issuer,
    aud: origin,
    sub: "fixture-ops",
    client_id: "fixture-ops",
    scope: diagnosticsScope,
    iat: Math.floor(Date.now() / 1000),
    exp: Math.floor(Date.now() / 1000) + 300,
    jti: crypto.randomUUID(),
    ...claims,
  })
    .setProtectedHeader({ alg: "RS256", kid: "fixture", typ: "at+jwt" })
    .sign(privateKey);
}

const database = {
  cutoff: "2026-12-29T00:00:00.000Z",
  live: 2,
  nonLive: 3,
  awaitingEligibility: 1,
  eligible: 1,
  retryDeferred: 1,
};
const totals = {
  total: { count: 4, bytes: 10 },
  live: { count: 1, bytes: 1 },
  nonLive: { count: 1, bytes: 2 },
  unmatched: { count: 1, bytes: 3 },
  unmanaged: { count: 1, bytes: 4 },
};

function fixture({
  partial = false,
  providerDown = false,
  production = false,
  cleanupFailure = false,
} = {}) {
  const targetOrigin = production ? "https://chalmerssangkor.se" : origin;
  const targetIssuer = production
    ? "https://portal.chalmerssangkor.se/api/auth"
    : issuer;
  const targetRuntime = production
    ? applicationRuntime("chalmers-sangkor", {
        NODE_ENV: "production",
        APP_ORIGIN: targetOrigin,
        ENVIRONMENT: "production",
        APP_VERSION: "1.2.3",
      })
    : runtime;
  let checkCalls = 0;
  let publicCheckCalls = 0;
  const scans: boolean[] = [];
  const audit: RemoteCommandAudit[] = [];
  let cleanups = 0;
  const files = {
    async cleanup() {
      cleanups++;
      if (cleanupFailure) throw Error("private fixture storage credential");
      return { deleted: 3, failed: 1 };
    },
    async diagnostics({ scanInventory = false } = {}) {
      scans.push(scanInventory);
      const inventory = !scanInventory
        ? { status: "not-requested" as const }
        : partial
          ? { status: "partial" as const, reason: "limit" as const, ...totals }
          : { status: "complete" as const, ...totals };
      return { database, inventory };
    },
  };
  const checks = createWebsiteFeatureRunner(
    [
      {
        feature: "database",
        run: async () => {
          checkCalls++;
        },
        reuseMs: checkReuseMs,
      },
      {
        feature: "public-address",
        run: async () => {
          publicCheckCalls++;
          throw new CheckError("http_404");
        },
        reuseMs: checkReuseMs,
      },
      { feature: "bookie", reuseMs: checkReuseMs },
    ],
    production,
  );
  const provider = async (url: string) => {
    if (providerDown) throw Error("private fixture credential");
    if (url === targetIssuer + "/.well-known/openid-configuration")
      return Response.json({
        issuer: targetIssuer,
        jwks_uri: targetIssuer + "/jwks",
      });
    if (url === targetIssuer + "/jwks") return Response.json({ keys: [jwk] });
    throw Error("Unexpected fixture URL");
  };
  const receiver = createOpsReceiver(
    targetRuntime,
    targetIssuer,
    checks,
    files,
    provider,
    (event) => {
      audit.push(event);
    },
  )!;
  return {
    checks,
    files,
    scans,
    calls: () => checkCalls,
    publicCalls: () => publicCheckCalls,
    cleanups: () => cleanups,
    audit,
    async read(path: string, bearer?: string, method = "GET", body?: string) {
      const headers = new Headers({ Cookie: "fixture-owner-session=present" });
      if (bearer) headers.set("Authorization", "Bearer " + bearer);
      if (body !== undefined) headers.set("Content-Type", "application/json");
      const response = await receiver(
        new Request(targetOrigin + "/api/ops/" + path + "/", {
          headers,
          method,
          body,
        }),
        path.split("/"),
      );
      expect(response.headers.get("Cache-Control")).toBe("no-store");
      return response;
    },
  };
}

test("website diagnostics fail closed without a deployed runtime and validated issuer", () => {
  const { checks, files } = fixture();
  expect(createOpsReceiver(runtime, undefined, checks, files)).toBeUndefined();
  expect(
    createOpsReceiver(
      applicationRuntime("chalmers-sangkor", { NODE_ENV: "development" }),
      issuer,
      checks,
      files,
    ),
  ).toBeUndefined();
});

test("every diagnostic requires a valid service token, not an owner session or another scope", async () => {
  const f = fixture();
  const paths = [
    "feature-health",
    "diagnostics",
    "diagnostics/storage",
    "diagnostics/storage-inventory",
    "maintenance",
  ];
  const wrongScope = await token({ scope: "api:website.revalidate" });
  for (const path of paths) {
    expect((await f.read(path)).status).toBe(401);
    expect((await f.read(path, "invalid")).status).toBe(401);
    expect((await f.read(path, wrongScope)).status).toBe(403);
  }
  const invalid: JWTPayload[] = [
    { aud: "https://chalmerssangkor.se" },
    { iss: "https://portal.chalmerssangkor.se/api/auth" },
    { sub: "user", act: { sub: "fixture-ops" }, sid: "session" },
    { client_id: undefined },
    { azp: "different-client" },
    { exp: 1 },
  ];
  for (const claims of invalid)
    expect(
      (await f.read("diagnostics/storage", await token(claims))).status,
    ).toBe(401);
  expect(
    (
      await f.read(
        "diagnostics/storage",
        await token({ scope: diagnosticsScope + ".extra" }),
      )
    ).status,
  ).toBe(403);
  expect(f.scans).toEqual([]);
  expect(f.calls()).toBe(0);
  expect(f.publicCalls()).toBe(0);
});

test("any authorized machine can read the same checks and explicit scalar storage diagnostics", async () => {
  const f = fixture();
  const first = await token();
  const second = await token({
    sub: "second-service",
    client_id: "second-service",
  });
  const response = await f.read("feature-health", first);
  expect(response.status).toBe(200);
  const health = await response.json();
  expect(health.runtime).toEqual(runtime.public);
  expect(health.checks).toEqual([
    {
      feature: "database",
      state: "ok",
      durationMs: expect.any(Number),
      checkedAt: expect.any(String),
      reuseMs: checkReuseMs,
    },
    {
      feature: "public-address",
      state: "failed",
      durationMs: expect.any(Number),
      reason: "error",
      checkedAt: expect.any(String),
      reuseMs: 0,
    },
    {
      feature: "bookie",
      state: "off",
      checkedAt: expect.any(String),
      reuseMs: 0,
    },
  ]);
  const reused = await (await f.read("feature-health", second)).json();
  expect(reused.checks[0]).toEqual(health.checks[0]);
  expect(f.calls()).toBe(1);
  expect(f.publicCalls()).toBe(2);
  const catalog = await (await f.read("diagnostics", first)).json();
  expect(catalog.runtime).toEqual(runtime.public);
  expect(catalog.diagnostics.map((item: { id: string }) => item.id)).toEqual([
    "storage",
    "storage-inventory",
  ]);
  expect(
    catalog.diagnostics.every(
      (item: { effect: string; parameters: unknown[] }) =>
        item.effect === "read" && item.parameters.length === 0,
    ),
  ).toBe(true);
  expect(f.scans).toEqual([]);
  const counts = await (await f.read("diagnostics/storage", second)).json();
  expect(counts.result).toMatchObject({
    state: "ok",
    values: {
      liveCount: 2,
      nonLiveCount: 3,
      awaitingEligibilityCount: 1,
      eligibleCount: 1,
      retryDeferredCount: 1,
    },
  });
  expect(f.scans).toEqual([false]);
  const inventory = await (
    await f.read("diagnostics/storage-inventory", second)
  ).json();
  expect(inventory.result).toMatchObject({
    state: "ok",
    values: {
      inventoryComplete: true,
      totalCount: 4,
      totalBytes: 10,
      observedUnmatchedCount: 1,
    },
  });
  await f.read("diagnostics/storage-inventory", first);
  expect(f.scans).toEqual([false, true]);
  expect((await f.read("diagnostics/cleanup", first)).status).toBe(404);
  expect(
    (await f.read("diagnostics/storage-inventory", first, "POST")).status,
  ).toBe(405);
  expect(f.scans).toEqual([false, true]);
});

test("partial inventory reports observed subtotals rather than pretending to know full totals", async () => {
  const f = fixture({ partial: true });
  const response = await f.read("diagnostics/storage-inventory", await token());
  expect((await response.json()).result).toMatchObject({
    state: "partial",
    values: {
      inventoryComplete: false,
      totalCount: null,
      totalBytes: null,
      observedCount: 4,
      observedBytes: 10,
    },
  });
});

test("provider failure is generic and never returns private errors", async () => {
  const f = fixture({ providerDown: true });
  const response = await f.read("feature-health", await token());
  expect(response.status).toBe(503);
  expect(await response.json()).toEqual({ code: "hub_unavailable" });
  expect(f.calls()).toBe(0);
});

test("an inventory adapter ignoring the timeout cannot stack new scans", async () => {
  const work = Promise.withResolvers<ReturnType<typeof diagnosticResult>>();
  let calls = 0;
  const read = diagnosticReader(
    () => {
      calls++;
      return work.promise;
    },
    { ttlMs: 0, timeoutMs: 1 },
  );
  expect((await read()).state).toBe("unavailable");
  expect((await read()).state).toBe("unavailable");
  expect(calls).toBe(1);
  work.resolve(diagnosticResult({ totalCount: 1 }));
  await Bun.sleep(1);
  expect((await read()).state).toBe("ok");
  expect(calls).toBe(2);
});

test("only production public-address HTTP 4xx is classified on the authorized API", async () => {
  const f = fixture({ production: true });
  const result = await (
    await f.read(
      "feature-health",
      await token({
        aud: "https://chalmerssangkor.se",
        iss: "https://portal.chalmerssangkor.se/api/auth",
      }),
    )
  ).json();
  expect(result.checks).toContainEqual({
    feature: "public-address",
    state: "failed",
    durationMs: expect.any(Number),
    checkedAt: expect.any(String),
    reason: "http_4xx",
    reuseMs: 0,
  });
});

test("public-address classification requires a current 4xx result and applies nowhere else", async () => {
  let status = 403;
  const original = globalThis.fetch;
  globalThis.fetch = Object.assign(async () => new Response(null, { status }), {
    preconnect: original.preconnect,
  });
  try {
    const publicCheck = {
      feature: "public-address",
      run: answers("https://fixture.invalid/health"),
    };
    const reader = createWebsiteFeatureRunner(
      [publicCheck, { ...publicCheck, feature: "bookie" }],
      true,
    );
    const [first, concurrent] = await Promise.all([reader(), reader()]);
    expect(first).toEqual(concurrent);
    expect(
      first.map((result) => result.state === "failed" && result.reason),
    ).toEqual(["http_4xx", "error"]);
    status = 503;
    expect(
      (await reader()).map(
        (result) => result.state === "failed" && result.reason,
      ),
    ).toEqual(["error", "error"]);
    status = 200;
    expect((await reader()).map((result) => result.state)).toEqual([
      "ok",
      "ok",
    ]);
    status = 404;
    expect(
      await createWebsiteFeatureRunner([publicCheck], false)(),
    ).toMatchObject([{ state: "failed", reason: "error" }]);
    expect(
      await createWebsiteFeatureRunner(
        [
          {
            ...publicCheck,
            run: async () => {
              throw Object.assign(Error("private details"), {
                code: "http_404",
              });
            },
          },
        ],
        true,
      )(),
    ).toMatchObject([{ state: "failed", reason: "error" }]);
  } finally {
    globalThis.fetch = original;
  }
});

test("maintenance catalog is read-only and cleanup needs the exact write scope", async () => {
  const f = fixture();
  const read = await token();
  const write = await token({ scope: storageCleanupScope });
  const path = "maintenance/storage-cleanup";
  const command = {
    requestId: crypto.randomUUID(),
    expectedVersion: "1.2.3",
    actorId: "github:1234",
  };
  const body = JSON.stringify(command);

  const catalog = await f.read("maintenance", read);
  expect(catalog.status).toBe(200);
  expect(await catalog.json()).toMatchObject({
    runtime: runtime.public,
    commands: [
      {
        id: "storage-cleanup",
        effect: "write",
        destructive: true,
        environments: ["development", "staging", "production"],
        parameters: [],
        metricKeys: ["deleted", "failed"],
      },
    ],
  });
  expect((await f.read("maintenance", write)).status).toBe(403);
  expect((await f.read(path, undefined, "POST", body)).status).toBe(401);
  expect((await f.read(path, read, "POST", body)).status).toBe(403);
  expect(
    (
      await f.read(
        path,
        await token({ scope: storageCleanupScope + ".extra" }),
        "POST",
        body,
      )
    ).status,
  ).toBe(403);
  expect(
    (
      await f.read(
        path,
        await token({
          scope: storageCleanupScope,
          aud: "https://chalmerssangkor.se",
        }),
        "POST",
        body,
      )
    ).status,
  ).toBe(401);
  expect(
    (
      await f.read(
        path,
        await token({
          scope: storageCleanupScope,
          iss: "https://portal.chalmerssangkor.se/api/auth",
        }),
        "POST",
        body,
      )
    ).status,
  ).toBe(401);
  expect(
    (
      await f.read(
        path,
        await token({
          scope: storageCleanupScope,
          sub: "user",
          sid: "session",
          act: { sub: "fixture-ops" },
        }),
        "POST",
        body,
      )
    ).status,
  ).toBe(401);
  expect((await f.read(path, write, "GET")).status).toBe(403);
  expect(
    (await f.read("maintenance/not-registered", write, "POST", body)).status,
  ).toBe(404);
  expect((await f.read(path, write, "POST", "not-json")).status).toBe(400);
  expect(
    (
      await f.read(
        path,
        write,
        "POST",
        JSON.stringify({ ...command, arbitrary: true }),
      )
    ).status,
  ).toBe(400);
  expect((await f.read(path, write, "POST", "x".repeat(2049))).status).toBe(
    400,
  );
  expect(
    (
      await f.read(
        path,
        write,
        "POST",
        JSON.stringify({ ...command, expectedVersion: "1.1.0" }),
      )
    ).status,
  ).toBe(409);
  expect(f.cleanups()).toBe(0);
  expect(f.audit).toEqual([]);

  const first = await f.read(path, write, "POST", body);
  expect(first.status).toBe(200);
  const result = await first.json();
  expect(result).toMatchObject({
    runtime: runtime.public,
    commandId: "storage-cleanup",
    requestId: command.requestId,
    outcome: "partial",
    values: { deleted: 3, failed: 1 },
  });
  expect(await (await f.read(path, write, "POST", body)).json()).toEqual(
    result,
  );
  expect(
    (
      await f.read(
        path,
        write,
        "POST",
        JSON.stringify({ ...command, actorId: "github:4321" }),
      )
    ).status,
  ).toBe(409);
  expect(f.cleanups()).toBe(1);
  expect(f.scans).toEqual([]);
  expect(f.audit).toEqual([
    expect.objectContaining({
      phase: "started",
      verifiedServiceId: "fixture-ops",
      assertedActorId: "github:1234",
      requestId: command.requestId,
    }),
    expect.objectContaining({
      phase: "reported",
      verifiedServiceId: "fixture-ops",
      assertedActorId: "github:1234",
      requestId: command.requestId,
      outcome: "partial",
    }),
  ]);
});

test("maintenance provider failure and wrong production issuer fail closed, without leaking details", async () => {
  const f = fixture({ production: true, cleanupFailure: true });
  const path = "maintenance/storage-cleanup";
  const command = {
    requestId: crypto.randomUUID(),
    expectedVersion: "1.2.3",
    actorId: "github:1234",
  };
  const body = JSON.stringify(command);
  const stagingToken = await token({ scope: storageCleanupScope });
  expect((await f.read(path, stagingToken, "POST", body)).status).toBe(401);
  expect(f.cleanups()).toBe(0);
  const prod = await token({
    scope: storageCleanupScope,
    aud: "https://chalmerssangkor.se",
    iss: "https://portal.chalmerssangkor.se/api/auth",
  });
  const response = await f.read(path, prod, "POST", body);
  expect(response.status).toBe(200);
  const result = await response.json();
  expect(result).toMatchObject({
    outcome: "unknown",
    runtime: { environment: "production" },
  });
  expect(result).not.toHaveProperty("values");
  expect(JSON.stringify(result)).not.toContain("private fixture");
  expect(f.cleanups()).toBe(1);
  expect(await (await f.read(path, prod, "POST", body)).json()).toEqual(result);
  expect(f.cleanups()).toBe(1);
});
