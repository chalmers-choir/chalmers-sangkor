import { expect, test } from "bun:test";
import { createHmac, randomUUID } from "node:crypto";
import { readFile } from "node:fs/promises";
import { get, put } from "@vercel/blob";
import { eq } from "drizzle-orm";
import { createDatabase } from "../../src/db/client";
import { mediaVersions } from "../../src/db/schema";
import type { ChoirContent } from "../../src/lib/choirs/contract";
import type { ConcertContent } from "../../src/lib/concerts/contract";
import type { ContactsPageContent } from "../../src/lib/contacts/contract";
import type { FrontPageContent } from "../../src/lib/front-page/contract";
import { imageAddress, type LibraryImage } from "../../src/lib/media/contract";
import { privateStorage } from "../../src/lib/media/storage";
import { mediaStore } from "../../src/lib/media/store";
import { requireDisposableDatabase } from "./disposable";
requireDisposableDatabase();
const base = process.env.BETTER_AUTH_URL!;
let ownerCookie: string | undefined;
async function login() {
  if (ownerCookie) return ownerCookie;
  const response = await fetch(`${base}/api/auth/sign-in/email/`, {
    method: "POST",
    headers: { Origin: base, "Content-Type": "application/json" },
    body: JSON.stringify({
      email: "owner@example.test",
      password: "Disposable owner password 42!",
    }),
  });
  expect(response.status).toBe(200);
  ownerCookie = response.headers
    .getSetCookie()
    .map((cookie) => cookie.split(";")[0])
    .join("; ");
  return ownerCookie;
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
  for (const operation of ["prepare", "metadata", "recover", "remove"])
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
    const published = await fetch(base + `/media/${prepared.id}/`);
    expect(published.status).toBe(200);
    expect(published.headers.get("cache-control")).toBe(
      "public, max-age=120, s-maxage=60, must-revalidate",
    );
    const cached = await fetch(base + `/media/${prepared.id}/`, {
      headers: { "If-None-Match": etag },
    });
    expect(cached.status).toBe(304);
    expect(cached.headers.get("cache-control")).toBe(
      "public, max-age=120, s-maxage=60, must-revalidate",
    );
    const hidden = await post(
      "/api/admin/concert/",
      { operation: "hide", id: fixture, expected: state.version },
      cookie,
    );
    expect(hidden.status).toBe(200);
    state = (await hidden.json()).state;
    const withdrawn = await fetch(base + `/media/${prepared.id}/`, {
      headers: { "If-None-Match": etag },
    });
    expect(withdrawn.status).toBe(404);
    expect(withdrawn.headers.get("cache-control")).toContain("no-store");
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

test("owner deliberately creates a library version; deletion queues until token expiry and late signed callbacks clean without resurrection", async () => {
  const cookie = await login();
  const bytes = await readFile("scripts/media-import/christmas-concert.webp");
  const input = {
    operation: "prepare",
    alt: "Disposable lifecycle HTTP image",
    credit: "",
    contentType: "image/webp",
    size: bytes.length,
  };
  const first = await (await post("/api/admin/media/", input, cookie)).json();
  const blob = await put(first.pathname, bytes, {
    access: "private",
    contentType: "image/webp",
    addRandomSuffix: false,
  });
  expect(
    (
      await post(
        "/api/admin/media/",
        { operation: "recover", id: first.id },
        cookie,
      )
    ).status,
  ).toBe(200);
  const next = await (
    await post("/api/admin/media/", { ...input, replaces: first.id }, cookie)
  ).json();
  await put(next.pathname, bytes, {
    access: "private",
    contentType: "image/webp",
    addRandomSuffix: false,
  });
  expect(
    (
      await post(
        "/api/admin/media/",
        { operation: "recover", id: next.id },
        cookie,
      )
    ).status,
  ).toBe(200);
  const images = await (
    await fetch(base + "/api/admin/media/", { headers: { Cookie: cookie } })
  ).json();
  expect(images.find((i: { id: string }) => i.id === first.id).mediaId).toBe(
    images.find((i: { id: string }) => i.id === next.id).mediaId,
  );
  expect(
    (
      await post(
        "/api/admin/media/",
        { operation: "remove", id: next.id },
        cookie,
        "https://other.invalid",
      )
    ).status,
  ).toBe(403);
  const queued = await post(
    "/api/admin/media/",
    { operation: "remove", id: next.id },
    cookie,
  );
  expect(await queued.json()).toMatchObject({
    removed: false,
    cleanupPending: true,
    retryAt: expect.any(String),
  });
  expect(
    (
      await fetch(base + `/api/admin/media/${next.id}/`, {
        headers: { Cookie: cookie },
      })
    ).status,
  ).toBe(404);
  expect(
    (
      await post(
        "/api/admin/media/",
        { operation: "recover", id: next.id },
        cookie,
      )
    ).status,
  ).toBe(409);
  // Fixture setup represents an upload reservation whose ten minute lifetime elapsed.
  // Policy assertions stay at protected HTTP and external SDK boundaries.
  const { createDatabase } = await import("../../src/db/client");
  const { mediaVersions } = await import("../../src/db/schema");
  const { eq } = await import("drizzle-orm");
  const database = createDatabase(process.env.DATABASE_URL!);
  try {
    await database.db
      .update(mediaVersions)
      .set({ expiresAt: new Date("2000-01-01") })
      .where(eq(mediaVersions.id, next.id));
  } finally {
    await database.close();
  }
  const removed = await post(
    "/api/admin/media/",
    { operation: "remove", id: next.id },
    cookie,
  );
  expect(await removed.json()).toEqual({
    removed: true,
    cleanupPending: false,
  });
  expect(
    await get(next.pathname, { access: "private", useCache: false }),
  ).toBeNull();
  // Simulate a transfer begun before expiry but finished after cleanup.
  const late = await put(next.pathname, bytes, {
    access: "private",
    contentType: "image/webp",
    addRandomSuffix: false,
  });
  const callback = {
    type: "blob.upload-completed",
    payload: { blob: late, tokenPayload: next.id },
  };
  const signature = createHmac("sha256", process.env.BLOB_READ_WRITE_TOKEN!)
    .update(JSON.stringify(callback))
    .digest("hex");
  expect(
    (await post("/api/admin/media/upload/", callback, "", base, signature))
      .status,
  ).toBe(200);
  expect(
    await get(next.pathname, { access: "private", useCache: false }),
  ).toBeNull();
  expect(
    (
      await fetch(base + `/api/admin/media/${next.id}/`, {
        headers: { Cookie: cookie },
      })
    ).status,
  ).toBe(404);
  const listed = await (
    await fetch(base + "/api/admin/media/", { headers: { Cookie: cookie } })
  ).json();
  expect(listed.some((i: { id: string }) => i.id === next.id)).toBe(false);
  expect(
    (
      await fetch(base + `/api/admin/media/${first.id}/`, {
        headers: { Cookie: cookie },
      })
    ).status,
  ).toBe(200);
  expect(blob.pathname).toBe(first.pathname);
});

type Draft<T> = { id: string; version: number; working: T; current: T | null };
type OwnerLibrary = ReturnType<typeof mediaStore>;

async function readDraft<T>(path: string, cookie: string): Promise<Draft<T>> {
  const response = await fetch(base + path, { headers: { Cookie: cookie } });
  expect(response.status).toBe(200);
  return response.json();
}

function saveDraft<T>(
  path: string,
  draft: Draft<T>,
  content: T,
  cookie: string,
) {
  return post(
    path,
    { operation: "save", id: draft.id, expected: draft.version, content },
    cookie,
  );
}

async function fixtureImage(
  library: OwnerLibrary,
  alt: string,
  credit: string,
) {
  const bytes = await readFile("scripts/media-import/christmas-concert.webp");
  const prepared = await library.prepare({
    alt,
    credit,
    contentType: "image/webp",
    size: bytes.length,
  });
  await privateStorage.put(prepared.pathname, bytes, "image/webp");
  await library.complete(prepared.id, prepared.pathname);
  return prepared;
}

test("all four image save paths capture library attribution and keep it on unchanged selections", async () => {
  const cookie = await login();
  const connection = createDatabase(process.env.DATABASE_URL!);
  const library = mediaStore(connection.db, privateStorage);
  try {
    const label = { alt: "Ny vald bild", credit: "Fotograf vid val" };
    const image = await fixtureImage(library, label.alt, label.credit);
    const address = imageAddress(image.id);
    async function select<T>(
      path: string,
      working: (draft: T) => T,
      attribution: (draft: T) => (string | undefined)[],
      expected: string[],
    ) {
      const initial = await readDraft<T>(path, cookie);
      const first = await saveDraft(
        path,
        initial,
        working(initial.working),
        cookie,
      );
      expect(first.status).toBe(200);
      const saved: Draft<T> = (await first.json()).state;
      expect(attribution(saved.working)).toEqual(expected);
      expect(saved.current).toEqual(initial.current);
      return async () => {
        const second = await saveDraft(
          path,
          saved,
          working(saved.working),
          cookie,
        );
        expect(second.status).toBe(200);
        const resaved: Draft<T> = (await second.json()).state;
        expect(attribution(resaved.working)).toEqual(expected);
        expect(resaved.current).toEqual(initial.current);
        expect(
          (await saveDraft(path, saved, working(saved.working), cookie)).status,
        ).toBe(409);
        expect(
          (await saveDraft(path, resaved, initial.working, cookie)).status,
        ).toBe(200);
      };
    }
    const checkFrontPage = await select<FrontPageContent>(
      "/api/admin/front-page/",
      (draft) => ({
        ...draft,
        image: address,
        alt: "Klienttext",
        credit: "Klientkredit",
      }),
      ({ alt, credit }) => [alt, credit],
      [label.alt, label.credit],
    );
    const checkConcert = await select<ConcertContent>(
      "/api/admin/concert/",
      (draft) => ({
        ...draft,
        image: address,
        featureAlt: "Klienttext",
        detailAlt: "Klienttext",
        imageCredit: "Klientkredit",
      }),
      ({ featureAlt, detailAlt, imageCredit }) => [
        featureAlt,
        detailAlt,
        imageCredit,
      ],
      [label.alt, label.alt, label.credit],
    );
    const checkChoir = await select<ChoirContent>(
      "/api/admin/choirs/kk/",
      (draft) => ({
        ...draft,
        image: address,
        conductorImage: address,
        alt: "Klienttext",
        credit: "Klientkredit",
        conductorImageAlt: "Klienttext",
        conductorImageCredit: "Klientkredit",
      }),
      ({ alt, credit, conductorImageAlt, conductorImageCredit }) => [
        alt,
        credit,
        conductorImageAlt,
        conductorImageCredit,
      ],
      [label.alt, label.credit, label.alt, label.credit],
    );
    const checkContacts = await select<ContactsPageContent>(
      "/api/admin/contacts/",
      (draft) => ({
        ...draft,
        contacts: draft.contacts.map((contact) => ({
          ...contact,
          image: address,
          imageAlt: "Klienttext",
          imageCredit: "Klientkredit",
        })),
      }),
      ({ contacts }) =>
        contacts.flatMap(({ imageAlt, imageCredit }) => [
          imageAlt,
          imageCredit,
        ]),
      [label.alt, label.credit, label.alt, label.credit],
    );
    const edited = await library.metadata(image.id, 1, {
      alt: "Senare text",
      credit: "Senare fotograf",
    });
    expect(edited.alt).toBe("Senare text");
    for (const check of [
      checkFrontPage,
      checkConcert,
      checkChoir,
      checkContacts,
    ])
      await check();
  } finally {
    await connection.close();
  }
});

test("conductor-only placements retain images and grant delivery only when published", async () => {
  const cookie = await login();
  const connection = createDatabase(process.env.DATABASE_URL!);
  const library = mediaStore(connection.db, privateStorage);
  const path = "/api/admin/choirs/kk/";
  const read = () => readDraft<ChoirContent>(path, cookie);

  try {
    const conductor = await fixtureImage(
      library,
      "Dirigentporträtt",
      "Porträttfotograf",
    );
    const candidate = await fixtureImage(
      library,
      "Grupporträtt",
      "Gruppfotograf",
    );
    const conductorImage = imageAddress(conductor.id);
    const before = await read();
    const invalid = {
      ...before.working,
      image: imageAddress(candidate.id),
      conductorImage: imageAddress(randomUUID()),
    };
    const stale = await saveDraft(
      path,
      { ...before, version: before.version + 1 },
      invalid,
      cookie,
    );
    expect(stale.status).toBe(409);
    const rejected = await saveDraft(path, before, invalid, cookie);
    expect(rejected.status).toBe(422);
    expect((await rejected.json()).error).toBe(
      "Välj en bild på dirigenten ur bildbiblioteket.",
    );
    expect(await read()).toEqual(before);

    expect(
      (
        await saveDraft(
          path,
          before,
          { ...before.working, conductorImage },
          cookie,
        )
      ).status,
    ).toBe(200);
    const selected = await read();
    expect(selected.working).toMatchObject({
      conductorImage,
      conductorImageAlt: "Dirigentporträtt",
      conductorImageCredit: "Porträttfotograf",
    });
    expect((await fetch(base + conductorImage)).status).toBe(404);
    expect(
      (
        await fetch(base + imageAddress(conductor.id, true), {
          headers: { Cookie: cookie },
        })
      ).status,
    ).toBe(200);
    const usage = async () =>
      (await library.list()).find(
        (image: LibraryImage) => image.id === conductor.id,
      )?.usage;
    expect(await usage()).toEqual([
      { unitId: before.id, label: "Kammarkören", snapshot: "working" },
    ]);
    const remove = () =>
      post(
        "/api/admin/media/",
        { operation: "remove", id: conductor.id },
        cookie,
      );
    expect((await remove()).status).toBe(409);

    const publish = (expected: number) =>
      post(path, { operation: "publish", expected }, cookie);
    expect((await publish(selected.version)).status).toBe(200);
    expect((await fetch(base + conductorImage)).status).toBe(200);
    expect(await (await fetch(base + "/om-oss/kammarkoren/")).text()).toContain(
      "Porträttfotograf",
    );
    expect(await library.publicImageIds()).toContain(conductor.id);
    expect((await usage())?.map(({ snapshot }) => snapshot)).toEqual([
      "working",
      "current",
    ]);

    const published = await read();
    expect(
      (
        await saveDraft(
          path,
          published,
          { ...published.working, conductorImage: "" },
          cookie,
        )
      ).status,
    ).toBe(200);
    const cleared = await read();
    expect(cleared.working).toMatchObject({
      conductorImage: "",
      conductorImageAlt: "",
      conductorImageCredit: "",
    });
    expect((await usage())?.map(({ snapshot }) => snapshot)).toEqual([
      "current",
    ]);
    expect((await fetch(base + conductorImage)).status).toBe(200);
    expect((await remove()).status).toBe(409);
    expect((await publish(cleared.version)).status).toBe(200);
    expect((await fetch(base + conductorImage)).status).toBe(404);
    expect(await library.publicImageIds()).not.toContain(conductor.id);

    await connection.db
      .update(mediaVersions)
      .set({ expiresAt: new Date(0) })
      .where(eq(mediaVersions.id, conductor.id));
    const removal = await remove();
    expect(removal.status).toBe(200);
    expect(await removal.json()).toMatchObject({
      removed: true,
      cleanupPending: false,
    });
    expect(await privateStorage.get(conductor.pathname)).toBeNull();
  } finally {
    await connection.close();
  }
});
