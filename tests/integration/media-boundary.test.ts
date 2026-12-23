import { expect, test } from "bun:test";
import { randomUUID } from "node:crypto";
import { readFile } from "node:fs/promises";
import { eq } from "drizzle-orm";
import { createDatabase } from "../../src/db/client";
import { mediaVersions } from "../../src/db/schema";
import type { ChoirContent } from "../../src/features/choirs/contract";
import type { ContactsPageContent } from "../../src/features/contacts/contract";
import type { FrontPageContent } from "../../src/features/front-page/contract";
import {
  imageAddress,
  type LibraryImage,
} from "../../src/features/media/contract";
import { privateStorage } from "../../src/features/media/storage";
import { mediaStore, uploadPathname } from "../../src/features/media/store";
import { requireDisposableDatabase } from "./disposable";
requireDisposableDatabase();
import { contentActions } from "../support/content-actions";
import { signInOwner } from "./owner-session";

const base = process.env.APP_ORIGIN!;

let ownerCookie: string | undefined;

async function login() {
  if (ownerCookie) return ownerCookie;
  ownerCookie = await signInOwner();
  return ownerCookie;
}

async function post(path: string, body: unknown, cookie = "", origin = base) {
  return fetch(base + path, {
    method: "POST",
    headers: {
      Cookie: cookie,
      Origin: origin,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(body),
  });
}

async function stored(pathname: string) {
  const object = await privateStorage.get(pathname);
  return object?.stream
    ? Buffer.from(await new Response(object.stream).arrayBuffer())
    : null;
}
test("media reads, writes and upload signing reject anonymous/forged sessions before touching storage", async () => {
  const response = await fetch(base + "/api/admin/media/");
  expect(response.status).toBe(401);
  expect(response.headers.get("cache-control")).toContain("no-store");
  expect(response.headers.get("x-robots-tag")).toContain("noindex");
  for (const operation of ["prepare", "metadata", "recover", "remove"])
    expect((await post("/api/admin/media/", { operation })).status).toBe(401);
  expect((await fetch(base + `/api/admin/media/${randomUUID()}/`)).status).toBe(
    401,
  );
  expect(
    (await fetch(base + "/admin/images/", { redirect: "manual" })).status,
  ).toBe(307);
});
test("owner uploads go through a presigned upload key and publish only checked bytes; public delivery follows publication", async () => {
  const cookie = await login();
  const bytes = await readFile("scripts/media-import/christmas-concert.webp");
  const request = {
    operation: "prepare",
    alt: "Privat uppladdningsprov",
    credit: "Testfotograf",
    contentType: "image/webp",
    size: bytes.length,
  };
  expect(
    (await post("/api/admin/media/", request, cookie, "https://other.invalid"))
      .status,
  ).toBe(403);
  const preparedResponse = await post("/api/admin/media/", request, cookie);
  expect(preparedResponse.status).toBe(200);
  const prepared = await preparedResponse.json();
  // The URL is signed for the upload key, never the published one, and for nothing else.
  const uploadUrl = new URL(prepared.uploadUrl);
  expect(uploadUrl.pathname).toEndWith("/" + uploadPathname(prepared.id));
  const elsewhere = new URL(uploadUrl);
  elsewhere.pathname = elsewhere.pathname.replace(
    uploadPathname(prepared.id),
    prepared.pathname,
  );
  expect((await fetch(elsewhere, { method: "PUT", body: bytes })).status).toBe(
    403,
  );
  const uploaded = await fetch(uploadUrl, {
    method: "PUT",
    body: bytes,
    headers: { "Content-Type": "image/webp" },
  });
  expect(uploaded.status).toBe(200);
  // Uploaded but unchecked: nothing is published.
  expect(await stored(prepared.pathname)).toBeNull();
  expect((await fetch(base + `/media/${prepared.id}/`)).status).toBe(404);
  const check = { operation: "recover", id: prepared.id };
  expect((await post("/api/admin/media/", check)).status).toBe(401);
  for (let attempt = 0; attempt < 2; attempt++)
    expect((await post("/api/admin/media/", check, cookie)).status).toBe(200);
  expect(await stored(prepared.pathname)).toEqual(bytes);
  expect(await stored(uploadPathname(prepared.id))).toBeNull();
  // Reusing the upload URL later can't change what was checked and published.
  await fetch(uploadUrl, {
    method: "PUT",
    body: Buffer.from("not an image"),
    headers: { "Content-Type": "image/webp" },
  });
  expect(await stored(prepared.pathname)).toEqual(bytes);
  const images = await (
    await fetch(base + "/api/admin/media/", { headers: { Cookie: cookie } })
  ).json();
  expect(
    images.filter((image: { id: string }) => image.id === prepared.id),
  ).toHaveLength(1);
  expect(JSON.stringify(images)).not.toContain(process.env.S3_ENDPOINT!);
  expect(JSON.stringify(images)).not.toContain(uploadPathname(prepared.id));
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
  // Publish a snapshot that places the image, then withdraw it.
  const { createDatabase } = await import("../../src/db/client");
  const { publicationUnits } = await import("../../src/db/schema");
  const { publicationStore } = await import("../../src/lib/publication/store");
  const { frontPageContract } =
    await import("../../src/features/front-page/contract");
  const { originalFrontPage } =
    await import("../../src/features/front-page/seed");
  const database = createDatabase(process.env.DATABASE_URL!);
  const fixture = `media-delivery:${prepared.id}`;
  try {
    const store = publicationStore(
      database.db,
      "front-page",
      frontPageContract,
    );
    await store.import(
      fixture,
      { ...originalFrontPage, image: `/media/${prepared.id}/` },
      true,
      [],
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
    state = await store.visibility(fixture, state.version, true);
    const withdrawn = await fetch(base + `/media/${prepared.id}/`, {
      headers: { "If-None-Match": etag },
    });
    expect(withdrawn.status).toBe(404);
    expect(withdrawn.headers.get("cache-control")).toContain("no-store");
    await store.visibility(fixture, state.version, false);
    expect((await fetch(base + `/media/${prepared.id}/`)).status).toBe(200);
  } finally {
    await database.db
      .delete(publicationUnits)
      .where(eq(publicationUnits.id, fixture));
    await database.close();
  }
});

test("owner deliberately creates a library version; deletion queues until upload expiry and late uploads never resurrect it", async () => {
  const cookie = await login();
  const bytes = await readFile("scripts/media-import/christmas-concert.webp");
  const input = {
    operation: "prepare",
    alt: "Disposable lifecycle HTTP image",
    credit: "",
    contentType: "image/webp",
    size: bytes.length,
  };
  const upload = (prepared: { uploadUrl: string }) =>
    fetch(prepared.uploadUrl, {
      method: "PUT",
      body: bytes,
      headers: { "Content-Type": "image/webp" },
    });
  const first = await (await post("/api/admin/media/", input, cookie)).json();
  expect((await upload(first)).status).toBe(200);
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
  expect((await upload(next)).status).toBe(200);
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
  // Policy assertions stay at protected HTTP and storage boundaries.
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
  expect(await stored(next.pathname)).toBeNull();
  // A transfer begun before expiry but finished after cleanup reaches only the upload key.
  await upload(next);
  expect(
    (
      await post(
        "/api/admin/media/",
        { operation: "recover", id: next.id },
        cookie,
      )
    ).status,
  ).toBe(409);
  expect(await stored(next.pathname)).toBeNull();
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
});

type Draft<T> = { id: string; version: number; working: T; current: T | null };
type OwnerLibrary = ReturnType<typeof mediaStore>;

type Unit = "front-page" | "contacts" | "choirs/kk";

async function readDraft<T>(unit: Unit, cookie: string): Promise<Draft<T>> {
  const response = await contentActions({ base, cookie }).read(unit);
  expect(response.status).toBe(200);
  return response.json();
}

function saveDraft<T>(unit: Unit, draft: Draft<T>, content: T, cookie: string) {
  return contentActions({ base, cookie }).write(unit, {
    operation: "save",
    expected: draft.version,
    content,
  });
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
      unit: Unit,
      working: (draft: T) => T,
      attribution: (draft: T) => (string | undefined)[],
      expected: string[],
    ) {
      const initial = await readDraft<T>(unit, cookie);
      const first = await saveDraft(
        unit,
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
          unit,
          saved,
          working(saved.working),
          cookie,
        );
        expect(second.status).toBe(200);
        const resaved: Draft<T> = (await second.json()).state;
        expect(attribution(resaved.working)).toEqual(expected);
        expect(resaved.current).toEqual(initial.current);
        expect(
          (await saveDraft(unit, saved, working(saved.working), cookie)).status,
        ).toBe(409);
        expect(
          (await saveDraft(unit, resaved, initial.working, cookie)).status,
        ).toBe(200);
      };
    }
    const checkFrontPage = await select<FrontPageContent>(
      "front-page",
      (draft) => ({
        ...draft,
        image: address,
        alt: "Klienttext",
        credit: "Klientkredit",
      }),
      ({ alt, credit }) => [alt, credit],
      [label.alt, label.credit],
    );
    const checkChoir = await select<ChoirContent>(
      "choirs/kk",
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
      "contacts",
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
    for (const check of [checkFrontPage, checkChoir, checkContacts])
      await check();
  } finally {
    await connection.close();
  }
});

test("conductor-only placements retain images and grant delivery only when published", async () => {
  const cookie = await login();
  const connection = createDatabase(process.env.DATABASE_URL!);
  const library = mediaStore(connection.db, privateStorage);
  const unit = "choirs/kk";
  const read = () => readDraft<ChoirContent>(unit, cookie);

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
      unit,
      { ...before, version: before.version + 1 },
      invalid,
      cookie,
    );
    expect(stale.status).toBe(409);
    const rejected = await saveDraft(unit, before, invalid, cookie);
    expect(rejected.status).toBe(422);
    expect((await rejected.json()).error).toBe(
      "Välj en bild på dirigenten ur bildbiblioteket.",
    );
    expect(await read()).toEqual(before);

    expect(
      (
        await saveDraft(
          unit,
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
      contentActions({ base, cookie }).write(unit, {
        operation: "publish",
        expected,
      });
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
          unit,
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
