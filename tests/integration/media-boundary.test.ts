import { expect, test } from "bun:test";
import { createHmac, randomUUID } from "node:crypto";
import { readFile } from "node:fs/promises";
import { put } from "@vercel/blob";
import { requireDisposableDatabase } from "./disposable";
requireDisposableDatabase();
const base = process.env.BETTER_AUTH_URL!;
async function login() {
  const response = await fetch(`${base}/api/auth/sign-in/email/`, {
    method: "POST",
    headers: { Origin: base, "Content-Type": "application/json" },
    body: JSON.stringify({
      email: "owner@example.test",
      password: "Disposable owner password 42!",
    }),
  });
  expect(response.status).toBe(200);
  return response.headers
    .getSetCookie()
    .map((cookie) => cookie.split(";")[0])
    .join("; ");
}
async function post(
  path: string,
  body: unknown,
  cookie = "",
  origin = base,
  signature?: string,
) {
  return fetch(base + path, {
    method: "POST",
    headers: {
      Cookie: cookie,
      Origin: origin,
      "Content-Type": "application/json",
      ...(signature ? { "x-vercel-signature": signature } : {}),
    },
    body: JSON.stringify(body),
  });
}
test("media reads, writes and token issuance reject anonymous/forged sessions before touching Blob", async () => {
  const response = await fetch(base + "/api/admin/media/");
  expect(response.status).toBe(401);
  expect(response.headers.get("cache-control")).toContain("no-store");
  expect(response.headers.get("x-robots-tag")).toContain("noindex");
  for (const operation of ["prepare", "metadata", "recover"])
    expect((await post("/api/admin/media/", { operation })).status).toBe(401);
  expect(
    (
      await post("/api/admin/media/upload/", {
        type: "blob.generate-client-token",
        payload: {
          pathname: "arbitrary",
          clientPayload: randomUUID(),
          multipart: false,
        },
      })
    ).status,
  ).toBe(401);
  expect((await fetch(base + `/api/admin/media/${randomUUID()}/`)).status).toBe(
    401,
  );
  expect(
    (await fetch(base + "/admin/images/", { redirect: "manual" })).status,
  ).toBe(307);
});
test("owner direct uploads bind immutable keys and real SDK signatures before completion; public delivery follows concert publication", async () => {
  const cookie = await login();
  const bytes = await readFile("scripts/media-import/christmas-concert.webp");
  const preparedResponse = await post(
    "/api/admin/media/",
    {
      operation: "prepare",
      alt: "Privat uppladdningsprov",
      credit: "Testfotograf",
      contentType: "image/webp",
      size: bytes.length,
    },
    cookie,
  );
  expect(preparedResponse.status).toBe(200);
  const prepared = await preparedResponse.json();
  const tokenRequest = {
    type: "blob.generate-client-token",
    payload: {
      pathname: prepared.pathname,
      clientPayload: prepared.id,
      multipart: false,
    },
  };
  expect(
    (
      await post(
        "/api/admin/media/upload/",
        tokenRequest,
        cookie,
        "https://other.invalid",
      )
    ).status,
  ).toBe(403);
  expect(
    (
      await post(
        "/api/admin/media/upload/",
        {
          ...tokenRequest,
          payload: { ...tokenRequest.payload, pathname: "arbitrary" },
        },
        cookie,
      )
    ).status,
  ).toBe(422);
  const tokenResponse = await post(
    "/api/admin/media/upload/",
    tokenRequest,
    cookie,
  );
  expect(tokenResponse.status).toBe(200);
  expect((await tokenResponse.json()).clientToken).toStartWith(
    "vercel_blob_client_",
  );
  const blob = await put(prepared.pathname, bytes, {
    access: "private",
    contentType: "image/webp",
    addRandomSuffix: false,
  });
  const body = {
    type: "blob.upload-completed",
    payload: { blob, tokenPayload: prepared.id },
  };
  // No browser cookies on a provider callback. The installed SDK verifies this HMAC.
  const signature = createHmac("sha256", process.env.BLOB_READ_WRITE_TOKEN!)
    .update(JSON.stringify(body))
    .digest("hex");
  expect((await post("/api/admin/media/upload/", body)).status).not.toBe(200);
  expect(
    (await post("/api/admin/media/upload/", body, "", base, "ab".repeat(32)))
      .status,
  ).not.toBe(200);
  expect((await fetch(base + `/media/${prepared.id}/`)).status).toBe(404);
  for (let attempt = 0; attempt < 2; attempt++)
    expect(
      (await post("/api/admin/media/upload/", body, "", base, signature))
        .status,
    ).toBe(200);
  const images = await (
    await fetch(base + "/api/admin/media/", { headers: { Cookie: cookie } })
  ).json();
  expect(
    images.filter((image: { id: string }) => image.id === prepared.id),
  ).toHaveLength(1);
  expect(JSON.stringify(images)).not.toContain("blob.vercel");
  expect(JSON.stringify(images)).not.toContain(prepared.pathname);
  const preview = await fetch(base + `/api/admin/media/${prepared.id}/`, {
    headers: { Cookie: cookie },
  });
  expect(preview.status).toBe(200);
  expect(preview.headers.get("cache-control")).toContain("private, no-store");
  expect(preview.headers.get("content-type")).toBe("image/webp");
  expect(preview.headers.get("x-content-type-options")).toBe("nosniff");
  expect((await preview.arrayBuffer()).byteLength).toBe(bytes.length);
  const etag = preview.headers.get("etag")!;
  expect(
    (
      await fetch(base + `/media/${prepared.id}/`, {
        headers: { "If-None-Match": etag },
      })
    ).status,
  ).toBe(404);
  expect(
    (
      await fetch(base + `/api/admin/media/${prepared.id}/`, {
        headers: { Cookie: cookie + "forged", "If-None-Match": etag },
      })
    ).status,
  ).toBe(401);
  // Concert photo controls are deferred. Seed a ready snapshot through the service
  // seam, then exercise the actual owner visibility HTTP boundary and delivery.
  const { createDatabase } = await import("../../src/db/client");
  const { publicationStore } = await import("../../src/lib/publication/store");
  const { concertContract } = await import("../../src/lib/concerts/contract");
  const { originalConcert } = await import("../../src/content/concert-import");
  const database = createDatabase(process.env.DATABASE_URL!);
  const fixture = `concert:media-${prepared.id}`;
  try {
    const store = publicationStore(database.db, "concert", concertContract);
    await store.import(
      fixture,
      {
        ...originalConcert,
        slug: `media-${prepared.id}`,
        image: `/media/${prepared.id}/`,
      },
      true,
      ["/", "/konserter/"],
    );
    let state = await store.read(fixture);
    expect(
      (
        await fetch(base + `/media/${prepared.id}/`, {
          headers: { "If-None-Match": etag },
        })
      ).status,
    ).toBe(304);
    const hidden = await post(
      "/api/admin/concert/",
      { operation: "hide", id: fixture, expected: state.version },
      cookie,
    );
    expect(hidden.status).toBe(200);
    state = (await hidden.json()).state;
    expect(
      (
        await fetch(base + `/media/${prepared.id}/`, {
          headers: { "If-None-Match": etag },
        })
      ).status,
    ).toBe(404);
    const shown = await post(
      "/api/admin/concert/",
      { operation: "show", id: fixture, expected: state.version },
      cookie,
    );
    expect(shown.status).toBe(200);
    state = (await shown.json()).state;
    expect((await fetch(base + `/media/${prepared.id}/`)).status).toBe(200);
    expect(
      (
        await post(
          "/api/admin/concert/",
          { operation: "restore", id: fixture, expected: state.version },
          cookie,
        )
      ).status,
    ).toBe(422);
    await post(
      "/api/admin/concert/",
      { operation: "hide", id: fixture, expected: state.version },
      cookie,
    );
  } finally {
    await database.close();
  }
});
