import { fixtureObjects, imageUpload } from "../support/media-upload";
import { inArray } from "drizzle-orm";
import { mediaVersions } from "../../src/db/schema";
import { expect, test } from "bun:test";
import { readFile } from "node:fs/promises";
import { createDatabase } from "../../src/db/client";
import { mediaStore } from "../../src/features/media/store";
import { requireDisposableDatabase } from "./disposable";
requireDisposableDatabase();
test("only completed, decoded images enter the reusable library; completion retries preserve identity", async () => {
  const connection = createDatabase(process.env.DATABASE_URL!);
  const createdIds: string[] = [];
  const bytes = await readFile("scripts/media-import/christmas-concert.webp");
  const storage = fixtureObjects(connection.db);
  const library = mediaStore(connection.db, storage);
  try {
    const pending = await library.prepare({
      alt: "Kören sjunger",
      credit: "CFFC, Hannah Oliv",
      contentType: "image/webp",
      size: bytes.length,
    });
    createdIds.push(pending.id);
    expect(
      (await library.list()).some((image) => image.id === pending.id),
    ).toBe(false);
    await Promise.all([
      library.complete(pending.id, imageUpload(bytes)),
      library.complete(pending.id, imageUpload(bytes)),
    ]);
    const images = (await library.list()).filter(
      (image) => image.id === pending.id,
    );
    expect(images).toHaveLength(1);
    expect(images[0]).toMatchObject({
      alt: "Kören sjunger",
      credit: "CFFC, Hannah Oliv",
      width: 1024,
      height: 683,
      contentType: "image/webp",
    });
    expect(JSON.stringify(images)).not.toContain("fileId");
    await library.complete(pending.id);
  } finally {
    if (createdIds.length)
      await connection.db
        .delete(mediaVersions)
        .where(inArray(mediaVersions.id, createdIds));
    await storage.dispose();
    await connection.close();
  }
});

test("malformed bytes, claimed types and oversize images never become selectable", async () => {
  const connection = createDatabase(process.env.DATABASE_URL!);
  const createdIds: string[] = [];
  let bytes = Buffer.from("not an image");
  const storage = fixtureObjects(connection.db);
  const library = mediaStore(connection.db, storage);
  try {
    const pending = await library.prepare({
      alt: "En bild",
      credit: "Fotograf",
      contentType: "image/webp",
      size: bytes.length,
    });
    createdIds.push(pending.id);
    await expect(
      library.complete(pending.id, imageUpload(bytes)),
    ).rejects.toThrow("avkodas");
    expect(
      (await library.list()).some((image) => image.id === pending.id),
    ).toBe(false);
    await expect(
      library.prepare({
        alt: "En bild",
        credit: "Fotograf",
        contentType: "image/svg+xml",
        size: 20,
      }),
    ).rejects.toThrow();
    await expect(
      library.prepare({
        alt: "En bild",
        credit: "Fotograf",
        contentType: "image/png",
        size: 12582913,
      }),
    ).rejects.toThrow();
    bytes = Buffer.alloc(20);
    await expect(
      library.complete(pending.id, imageUpload(bytes)),
    ).rejects.toThrow("stor");
  } finally {
    if (createdIds.length)
      await connection.db
        .delete(mediaVersions)
        .where(inArray(mediaVersions.id, createdIds));
    await storage.dispose();
    await connection.close();
  }
});

test("draft bytes are owner-only; hiding a unit revokes current delivery without discarding its working image", async () => {
  const { frontPageContract } =
    await import("../../src/features/front-page/contract");
  const { originalFrontPage } =
    await import("../../src/features/front-page/seed");
  const { publicationStore } = await import("../../src/lib/publication/store");
  const connection = createDatabase(process.env.DATABASE_URL!);
  const createdIds: string[] = [];
  const bytes = await readFile("scripts/media-import/christmas-concert.webp");
  const storage = fixtureObjects(connection.db);
  const library = mediaStore(connection.db, storage);
  try {
    async function image() {
      const pending = await library.prepare({
        alt: "Kören",
        credit: "Fotograf",
        contentType: "image/webp",
        size: bytes.length,
      });
      createdIds.push(pending.id);
      await library.complete(pending.id, imageUpload(bytes));
      return pending.id;
    }
    const first = await image(),
      second = await image();
    const store = publicationStore(
      connection.db,
      "front-page",
      frontPageContract,
    );
    const id = "test:" + crypto.randomUUID();
    await store.import(
      id,
      { ...originalFrontPage, image: `/media/${first}/` },
      true,
      [],
    );
    let state = await store.read(id);
    state = await store.save(id, state.version, {
      ...state.working,
      image: `/media/${second}/`,
      credit: "Ny fotograf",
    });
    expect(await library.delivery(second, false)).toBeNull();
    const preview = await library.delivery(second, true);
    expect(preview?.statusCode).toBe(200);
    const etag = preview!.blob.etag;
    expect(await library.delivery(second, false, etag)).toBeNull();
    state = await store.publish(id, state.version);
    expect((await library.delivery(second, false, etag))?.statusCode).toBe(304);
    expect(await library.delivery(first, false)).toBeNull();
    state = await store.visibility(id, state.version, true);
    expect(state.working.image).toBe(`/media/${second}/`);
    expect(state.current?.credit).toBe("Ny fotograf");
    expect(await library.delivery(first, false)).toBeNull();
    expect(await library.delivery(second, false, etag)).toBeNull();
    await expect(
      store.save(id, state.version, {
        ...state.working,
        image: `/media/${crypto.randomUUID()}/`,
      }),
    ).rejects.toThrow();
  } finally {
    if (createdIds.length)
      await connection.db
        .delete(mediaVersions)
        .where(inArray(mediaVersions.id, createdIds));
    await storage.dispose();
    await connection.close();
  }
});

test("a transient storage failure can be recovered without a duplicate entry; unknown credits stay blank and stale metadata saves fail", async () => {
  const connection = createDatabase(process.env.DATABASE_URL!);
  const bytes = await readFile("scripts/media-import/christmas-concert.webp");
  let unavailable = true;
  const storage = fixtureObjects(connection.db);
  const library = mediaStore(connection.db, {
    ...storage,
    async write(...args) {
      if (unavailable) throw new Error("Temporary storage outage");
      return storage.write(...args);
    },
  });
  const pending = await library.prepare({
    alt: "Photographer unknown",
    credit: "",
    contentType: "image/webp",
    size: bytes.length,
  });
  try {
    await expect(
      library.complete(pending.id, imageUpload(bytes)),
    ).rejects.toThrow("outage");
    expect(
      (await library.list()).some((image) => image.id === pending.id),
    ).toBe(false);
    unavailable = false;
    await library.complete(pending.id, imageUpload(bytes));
    const first = (await library.list()).find(
      (image) => image.id === pending.id,
    )!;
    expect(first.credit).toBe("");
    const edited = await library.metadata(first.id, first.revision, {
      alt: "New default description",
      credit: "",
    });
    expect(edited.credit).toBe("");
    await expect(
      library.metadata(first.id, first.revision, {
        alt: "Stale edit",
        credit: "Invented attribution",
      }),
    ).rejects.toThrow("ändrats");
    await library.complete(pending.id, imageUpload(bytes));
    expect(
      (await library.list()).find((image) => image.id === pending.id),
    ).toEqual(edited);
  } finally {
    await connection.db
      .delete(mediaVersions)
      .where(inArray(mediaVersions.id, [pending.id]));
    await storage.dispose();
    await connection.close();
  }
});
