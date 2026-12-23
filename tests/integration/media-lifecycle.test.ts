import { expect, test, setSystemTime } from "bun:test";
import { readFile } from "node:fs/promises";
import { eq, inArray } from "drizzle-orm";
import { mediaVersions, publicationUnits } from "../../src/db/schema";
import { createDatabase } from "../../src/db/client";
import { mediaStore } from "../../src/features/media/store";
import {
  publicationStore,
  type PublicationContract,
} from "../../src/lib/publication/store";
import {
  imageAttribution,
  validateImageReference,
} from "../../src/features/media/reference";
import { requireDisposableDatabase } from "./disposable";
requireDisposableDatabase();

// Typed restorable shared-unit fixture with a front-page image placement.
type Placement = { image: string; title: string };

const contract: PublicationContract<Placement> = {
  parse(value) {
    const row = value as Placement;
    if (typeof row.image !== "string") throw new Error("Invalid placement");
    return row;
  },
  async validateReferences(value, tx) {
    await validateImageReference(value.image, tx);
  },
};
test("replacement preserves other placements and hidden current references; unused cleanup retries", async () => {
  const connection = createDatabase(process.env.DATABASE_URL!);
  const createdImages: string[] = [],
    createdUnits: string[] = [];
  const bytes = await readFile("scripts/media-import/christmas-concert.webp");
  let unavailable = true;
  const library = mediaStore(connection.db, {
    async get() {
      return {
        statusCode: 200,
        stream: new Blob([new Uint8Array(bytes)]).stream(),
        blob: { contentType: "image/webp", etag: '"lifecycle"' },
      };
    },
    async del() {
      if (unavailable) throw new Error("Temporary cleanup outage");
    },
  });
  const content = publicationStore(connection.db, "front-page", contract);
  const input = {
    alt: "Lifecycle image",
    credit: "",
    contentType: "image/webp",
    size: bytes.length,
  };
  try {
    const original = await library.prepare(input);
    createdImages.push(original.id);
    await library.complete(original.id, original.pathname);
    const replacement = await library.prepare({
      ...input,
      replaces: original.id,
    });
    createdImages.push(replacement.id);
    await library.complete(replacement.id, replacement.pathname);
    const images = await library.list();
    expect(images.find((i) => i.id === replacement.id)?.mediaId).toBe(
      images.find((i) => i.id === original.id)?.mediaId,
    );
    expect(images.find((i) => i.id === original.id)?.fileVersion).toBe(1);
    expect(images.find((i) => i.id === replacement.id)?.fileVersion).toBe(2);
    const one = "media-test:" + crypto.randomUUID(),
      two = "media-test:" + crypto.randomUUID();
    createdUnits.push(one, two);
    await content.import(
      one,
      { title: "First placement", image: `/media/${original.id}/` },
      true,
      [],
    );
    await content.import(
      two,
      { title: "Second placement", image: `/media/${original.id}/` },
      true,
      [],
    );
    let state = await content.read(one);
    state = await content.save(one, state.version, {
      title: "First replacement",
      image: `/media/${replacement.id}/`,
    });
    state = await content.publish(one, state.version);
    expect((await content.read(two)).current?.image).toBe(
      `/media/${original.id}/`,
    );
    await expect(library.remove(original.id)).rejects.toThrow("används");
    await content.visibility(one, state.version, true);
    await expect(library.remove(original.id)).rejects.toThrow("används");
    expect(
      (await library.list())
        .find((i) => i.id === original.id)
        ?.usage?.some((u) => u.snapshot === "current"),
    ).toBe(true);
    const unused = await library.prepare(input);
    createdImages.push(unused.id);
    await library.complete(unused.id, unused.pathname);
    expect(await library.remove(unused.id)).toMatchObject({
      removed: false,
      cleanupPending: true,
      retryAt: expect.any(String),
    });
    const waiting = async () =>
      (await library.list()).find((i) => i.id === unused.id)?.removableAt;
    expect(await waiting()).toEqual(expect.any(String));
    setSystemTime(new Date(Date.now() + 11 * 60 * 1000));
    expect(await waiting()).toBeUndefined();
    expect(await library.remove(unused.id)).toEqual({
      removed: false,
      cleanupPending: true,
    });
    expect(await library.delivery(unused.id, true)).toBeNull();
    await expect(
      content.save(two, (await content.read(two)).version, {
        title: "Deleted",
        image: `/media/${unused.id}/`,
      }),
    ).rejects.toThrow();
    await library.complete(unused.id, unused.pathname);
    expect(await library.delivery(unused.id, true)).toBeNull();
    unavailable = false;
    expect(await library.remove(unused.id)).toEqual({
      removed: true,
      cleanupPending: false,
    });
    expect((await library.list()).some((i) => i.id === unused.id)).toBe(false);
    // A cleanup outage after a late transfer resurfaces the retained retry entry.
    unavailable = true;
    await library.complete(unused.id, unused.pathname);
    expect(
      (await library.list()).find((i) => i.id === unused.id)?.deletionPending,
    ).toBe(true);
    unavailable = false;
    expect(await library.remove(unused.id)).toEqual({
      removed: true,
      cleanupPending: false,
    });
    // Late signed callback cannot turn the retained tombstone into usable content.
    await library.complete(unused.id, unused.pathname);
    expect(await library.delivery(unused.id, true)).toBeNull();
    expect((await library.list()).some((i) => i.id === unused.id)).toBe(false);
  } finally {
    setSystemTime();
    if (createdUnits.length)
      await connection.db
        .delete(publicationUnits)
        .where(inArray(publicationUnits.id, createdUnits));
    if (createdImages.length)
      await connection.db
        .delete(mediaVersions)
        .where(inArray(mediaVersions.id, createdImages));
    await connection.close();
  }
});

function latch() {
  let resolve!: () => void;
  const promise = new Promise<void>((done) => {
    resolve = done;
  });
  return { promise, resolve };
}
test("a publication in flight keeps its version, and a deletion in flight rejects new references", async () => {
  const connection = createDatabase(process.env.DATABASE_URL!);
  const createdImages: string[] = [],
    createdUnits: string[] = [];
  const bytes = await readFile("scripts/media-import/christmas-concert.webp");
  const deleting = latch(),
    finishDeletion = latch();
  const library = mediaStore(connection.db, {
    async get() {
      return {
        statusCode: 200,
        stream: new Blob([new Uint8Array(bytes)]).stream(),
        blob: { contentType: "image/webp", etag: '"race"' },
      };
    },
    async del() {
      deleting.resolve();
      await finishDeletion.promise;
    },
  });
  const input = {
    alt: "Race fixture",
    credit: "",
    contentType: "image/webp",
    size: bytes.length,
  };
  try {
    const original = await library.prepare(input);
    createdImages.push(original.id);
    await library.complete(original.id, original.pathname);
    const held = latch(),
      release = latch();
    let pause = false;
    const delayed: PublicationContract<Placement> = {
      ...contract,
      async validateReferences(value, tx) {
        await validateImageReference(value.image, tx);
        if (pause) {
          held.resolve();
          await release.promise;
        }
      },
    };
    const store = publicationStore(connection.db, "front-page", delayed);
    const id = "media-race:" + crypto.randomUUID();
    createdUnits.push(id);
    await store.import(
      id,
      { title: "Racing placement", image: `/media/${original.id}/` },
      false,
      [],
    );
    pause = true;
    const publish = store.publish(id, (await store.read(id)).version);
    await held.promise;
    const remove = library.remove(original.id);
    release.resolve();
    const results = await Promise.allSettled([publish, remove]);
    expect(results.map((r) => r.status)).toEqual(["fulfilled", "rejected"]);
    expect((await store.read(id)).current?.image).toBe(
      `/media/${original.id}/`,
    );
    const selected = await library.prepare(input);
    createdImages.push(selected.id);
    await library.complete(selected.id, selected.pathname);
    const selectionLocked = latch();
    const finishSave = latch();
    pause = false;
    const selection = store.savePrepared(
      id,
      (await store.read(id)).version,
      async (_previous, tx) => {
        const image = `/media/${selected.id}/`;
        const { alt } = await imageAttribution(tx, image);
        selectionLocked.resolve();
        await finishSave.promise;
        return { title: alt, image };
      },
    );
    await Promise.race([selectionLocked.promise, selection]);
    const removalAfterSelection = library.remove(selected.id);
    finishSave.resolve();
    await expect(selection).resolves.toMatchObject({
      working: { image: `/media/${selected.id}/`, title: input.alt },
    });
    await expect(removalAfterSelection).rejects.toThrow("Bilden används");

    const unused = await library.prepare(input);
    createdImages.push(unused.id);
    await library.complete(unused.id, unused.pathname);
    setSystemTime(new Date(Date.now() + 11 * 60 * 1000));
    const removal = library.remove(unused.id);
    await deleting.promise;
    pause = false;
    const save = store.savePrepared(
      id,
      (await store.read(id)).version,
      async (_previous, tx) => {
        const image = `/media/${unused.id}/`;
        await imageAttribution(tx, image);
        return { title: "Too late", image };
      },
    );
    finishDeletion.resolve();
    await expect(save).rejects.toThrow("Välj en bild ur bildbiblioteket.");
    await removal;
  } finally {
    finishDeletion.resolve();
    setSystemTime();
    if (createdUnits.length)
      await connection.db
        .delete(publicationUnits)
        .where(inArray(publicationUnits.id, createdUnits));
    if (createdImages.length)
      await connection.db
        .delete(mediaVersions)
        .where(inArray(mediaVersions.id, createdImages));
    await connection.close();
  }
});

test("public inventory and retention use declared placements, including legacy Contacts snapshots", async () => {
  const connection = createDatabase(process.env.DATABASE_URL!);
  const id = `media-legacy-contacts:${crypto.randomUUID()}`;
  const bytes = await readFile("scripts/media-import/christmas-concert.webp");
  const library = mediaStore(connection.db, {
    async get() {
      return {
        statusCode: 200,
        stream: new Blob([new Uint8Array(bytes)]).stream(),
        blob: { contentType: "image/webp", etag: '"placement"' },
      };
    },
  });
  const version = await library.prepare({
    alt: "Legacy contact portrait",
    credit: "",
    contentType: "image/webp",
    size: bytes.length,
  });
  try {
    await library.complete(version.id, version.pathname);
    const address = `/media/${version.id}/`;
    const prose = { description: address, notes: { image: address } };
    await connection.db.insert(publicationUnits).values({
      id,
      kind: "contacts",
      working: prose,
      current: prose,
      paths: [],
    });
    expect(await library.delivery(version.id, false)).toBeNull();
    expect(await library.publicImageIds()).not.toContain(version.id);
    expect(
      (await library.list()).find(({ id }) => id === version.id)?.usage,
    ).toEqual([]);

    const contacts = [{ image: address }, { name: "Contact without a photo" }];
    await connection.db
      .update(publicationUnits)
      .set({
        working: contacts,
        current: contacts,
      })
      .where(eq(publicationUnits.id, id));
    expect((await library.delivery(version.id, false))?.statusCode).toBe(200);
    expect(await library.publicImageIds()).toContain(version.id);
    const image = (await library.list()).find(({ id }) => id === version.id);
    expect(image?.usage?.map(({ snapshot }) => snapshot)).toEqual([
      "working",
      "current",
    ]);

    await connection.db
      .update(publicationUnits)
      .set({ hidden: true })
      .where(eq(publicationUnits.id, id));
    expect(await library.delivery(version.id, false)).toBeNull();
    expect(await library.publicImageIds()).not.toContain(version.id);
    await expect(library.remove(version.id)).rejects.toThrow("Bilden används");
  } finally {
    await connection.db
      .delete(publicationUnits)
      .where(eq(publicationUnits.id, id));
    await connection.db
      .delete(mediaVersions)
      .where(eq(mediaVersions.id, version.id));
    await connection.close();
  }
});
test("previous publications do not retain an unused image", async () => {
  const connection = createDatabase(process.env.DATABASE_URL!);
  const createdImages: string[] = [],
    createdUnits: string[] = [];
  const bytes = await readFile("scripts/media-import/christmas-concert.webp");
  const library = mediaStore(connection.db, {
    async get() {
      return {
        statusCode: 200,
        stream: new Blob([new Uint8Array(bytes)]).stream(),
        blob: { contentType: "image/webp", etag: '"previous"' },
      };
    },
    async del() {},
  });
  try {
    const input = {
      alt: "Retained original",
      credit: "",
      contentType: "image/webp",
      size: bytes.length,
    };
    const original = await library.prepare(input);
    createdImages.push(original.id);
    await library.complete(original.id, original.pathname);
    const next = await library.prepare({ ...input, replaces: original.id });
    createdImages.push(next.id);
    await library.complete(next.id, next.pathname);
    const store = publicationStore(connection.db, "front-page", contract),
      id = "media-previous:" + crypto.randomUUID();
    createdUnits.push(id);
    await store.import(
      id,
      { title: "Previous-only image", image: `/media/${original.id}/` },
      true,
      [],
    );
    let state = await store.read(id);
    state = await store.save(id, state.version, {
      title: "Replacement",
      image: `/media/${next.id}/`,
    });
    await store.publish(id, state.version);
    expect(
      (await library.list())
        .find((i) => i.id === original.id)
        ?.usage?.map((u) => u.snapshot),
    ).toEqual([]);
    expect(await library.remove(original.id)).toMatchObject({
      removed: false,
      cleanupPending: true,
    });
  } finally {
    if (createdUnits.length)
      await connection.db
        .delete(publicationUnits)
        .where(inArray(publicationUnits.id, createdUnits));
    if (createdImages.length)
      await connection.db
        .delete(mediaVersions)
        .where(inArray(mediaVersions.id, createdImages));
    await connection.close();
  }
});
