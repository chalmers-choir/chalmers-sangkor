import { storedFiles } from "@chalmers-choir/storage/files";
import { fixtureObjects, imageUpload } from "../support/media-upload";
import { expect, test } from "bun:test";
import { readFile } from "node:fs/promises";
import { eq, inArray } from "drizzle-orm";
import { mediaVersions, publicationUnits } from "../../src/db/schema";
import { createDatabase } from "../../src/db/client";
import { mediaStore } from "../../src/features/media/store";
import { managedImages } from "../../src/features/media/storage";
import { storageDiagnostics } from "../../src/lib/ops/diagnostics";
import { websiteMaintenance } from "../../src/lib/ops/maintenance";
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
  let unavailable = false;
  const storage = fixtureObjects(connection.db);
  const library = mediaStore(connection.db, {
    ...storage,
    async delete(key) {
      if (unavailable) throw new Error("Temporary cleanup outage");
      await storage.delete(key);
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
    await library.complete(original.id, imageUpload(bytes));
    const replacement = await library.prepare({
      ...input,
      replaces: original.id,
    });
    createdImages.push(replacement.id);
    await library.complete(replacement.id, imageUpload(bytes));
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
    await library.complete(unused.id, imageUpload(bytes));
    const fileId = (await library.pending(unused.id)).fileId!;
    expect(await library.remove(unused.id)).toEqual({ removed: true });
    expect(await library.delivery(unused.id, true)).toBeNull();
    expect((await library.list()).some((i) => i.id === unused.id)).toBe(false);
    expect(await storage.read("files/" + fileId)).toEqual(
      new Uint8Array(bytes),
    );
    await expect(
      content.save(two, (await content.read(two)).version, {
        title: "Deleted",
        image: `/media/${unused.id}/`,
      }),
    ).rejects.toThrow();
    await expect(
      library.complete(unused.id, imageUpload(bytes)),
    ).rejects.toThrow("borttagen");
    // Shared retention must not delete a live object or one inside the 90-day window.
    expect((await library.cleanup()).deleted).toBe(0);
    await connection.db
      .update(storedFiles)
      .set({ deleteAfter: new Date(0) })
      .where(eq(storedFiles.id, fileId));
    unavailable = true;
    expect(await library.cleanup()).toMatchObject({ failed: 1 });
    expect(await storage.read("files/" + fileId)).toEqual(
      new Uint8Array(bytes),
    );
    await connection.db
      .update(storedFiles)
      .set({ retryAfter: new Date(0) })
      .where(eq(storedFiles.id, fileId));
    unavailable = false;
    expect(await library.cleanup()).toMatchObject({ deleted: 1, failed: 0 });
    await expect(storage.read("files/" + fileId)).rejects.toThrow("missing");
    expect(await library.delivery(unused.id, true)).toBeNull();
  } finally {
    if (createdUnits.length)
      await connection.db
        .delete(publicationUnits)
        .where(inArray(publicationUnits.id, createdUnits));
    if (createdImages.length)
      await connection.db
        .delete(mediaVersions)
        .where(inArray(mediaVersions.id, createdImages));
    await storage.dispose();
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
test("a publication in flight keeps its version, and a retired version rejects new references", async () => {
  const connection = createDatabase(process.env.DATABASE_URL!);
  const createdImages: string[] = [],
    createdUnits: string[] = [];
  const bytes = await readFile("scripts/media-import/christmas-concert.webp");
  const storage = fixtureObjects(connection.db);
  const library = mediaStore(connection.db, storage);
  const input = {
    alt: "Race fixture",
    credit: "",
    contentType: "image/webp",
    size: bytes.length,
  };
  try {
    const original = await library.prepare(input);
    createdImages.push(original.id);
    await library.complete(original.id, imageUpload(bytes));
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
    await library.complete(selected.id, imageUpload(bytes));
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
    await library.complete(unused.id, imageUpload(bytes));
    await library.remove(unused.id);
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
    await expect(save).rejects.toThrow("Välj en bild ur bildbiblioteket.");
  } finally {
    if (createdUnits.length)
      await connection.db
        .delete(publicationUnits)
        .where(inArray(publicationUnits.id, createdUnits));
    if (createdImages.length)
      await connection.db
        .delete(mediaVersions)
        .where(inArray(mediaVersions.id, createdImages));
    await storage.dispose();
    await connection.close();
  }
});

test("public inventory and retention use declared placements, including legacy Contacts snapshots", async () => {
  const connection = createDatabase(process.env.DATABASE_URL!);
  const id = `media-legacy-contacts:${crypto.randomUUID()}`;
  const bytes = await readFile("scripts/media-import/christmas-concert.webp");
  const storage = fixtureObjects(connection.db);
  const library = mediaStore(connection.db, storage);
  const version = await library.prepare({
    alt: "Legacy contact portrait",
    credit: "",
    contentType: "image/webp",
    size: bytes.length,
  });
  try {
    await library.complete(version.id, imageUpload(bytes));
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
    await storage.dispose();
    await connection.close();
  }
});
test("previous publications do not retain an unused image", async () => {
  const connection = createDatabase(process.env.DATABASE_URL!);
  const createdImages: string[] = [],
    createdUnits: string[] = [];
  const bytes = await readFile("scripts/media-import/christmas-concert.webp");
  const storage = fixtureObjects(connection.db);
  const library = mediaStore(connection.db, storage);
  try {
    const input = {
      alt: "Retained original",
      credit: "",
      contentType: "image/webp",
      size: bytes.length,
    };
    const original = await library.prepare(input);
    createdImages.push(original.id);
    await library.complete(original.id, imageUpload(bytes));
    const next = await library.prepare({ ...input, replaces: original.id });
    createdImages.push(next.id);
    await library.complete(next.id, imageUpload(bytes));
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
    expect(await library.remove(original.id)).toEqual({ removed: true });
  } finally {
    if (createdUnits.length)
      await connection.db
        .delete(publicationUnits)
        .where(inArray(publicationUnits.id, createdUnits));
    if (createdImages.length)
      await connection.db
        .delete(mediaVersions)
        .where(inArray(mediaVersions.id, createdImages));
    await storage.dispose();
    await connection.close();
  }
});

test("Ops diagnostics describe the real managed rows and bucket without modifying either", async () => {
  const connection = createDatabase(process.env.DATABASE_URL!);
  const objects = fixtureObjects(connection.db);
  const files = managedImages(connection.db, objects);
  const before = await files.diagnostics({ scanInventory: true });
  expect(before.inventory.status).toBe("complete");
  if (before.inventory.status !== "complete")
    throw Error("Fixture inventory must be complete");

  const bytes = new Uint8Array([1, 2, 3]);
  try {
    const live = await files.save(
      bytes,
      "application/octet-stream",
      async (_tx, id) => id,
    );
    const retired = await files.save(
      bytes,
      "application/octet-stream",
      async (_tx, id) => id,
    );
    await connection.db.transaction((tx) => files.retire(tx, retired));
    const diagnostics = storageDiagnostics(files);
    const counts = await diagnostics.storage();
    expect(counts).toMatchObject({
      state: "ok",
      values: {
        liveCount: before.database.live + 1,
        nonLiveCount: before.database.nonLive + 1,
        awaitingEligibilityCount: before.database.awaitingEligibility + 1,
      },
    });
    const inventory = await diagnostics.inventory();
    expect(inventory).toMatchObject({
      state: "ok",
      values: {
        inventoryComplete: true,
        totalCount: before.inventory.total.count + 2,
        totalBytes: before.inventory.total.bytes + bytes.length * 2,
        observedLiveCount: before.inventory.live.count + 1,
        observedNonLiveCount: before.inventory.nonLive.count + 1,
      },
    });
    expect(JSON.stringify(inventory)).not.toContain(live);
    expect(JSON.stringify(inventory)).not.toContain(retired);
    expect(await objects.read("files/" + live)).toEqual(bytes);
    expect(await objects.read("files/" + retired)).toEqual(bytes);
    expect(
      await connection.db
        .select()
        .from(storedFiles)
        .where(inArray(storedFiles.id, [live, retired])),
    ).toHaveLength(2);
  } finally {
    await objects.dispose();
    await connection.close();
  }
});

test("Ops managed cleanup deletes only eligible files and does not sweep website media reservations", async () => {
  const connection = createDatabase(process.env.DATABASE_URL!);
  const objects = fixtureObjects(connection.db);
  const files = managedImages(connection.db, objects);
  const library = mediaStore(connection.db, objects);
  const bytes = new Uint8Array([1, 2, 3]);
  let pendingId: string | undefined;
  try {
    const pending = await library.prepare({
      alt: "Expired reservation",
      credit: "",
      contentType: "image/webp",
      size: 3,
    });
    pendingId = pending.id;
    await connection.db
      .update(mediaVersions)
      .set({ expiresAt: new Date(0) })
      .where(eq(mediaVersions.id, pending.id));
    const save = () =>
      files.save(bytes, "application/octet-stream", async (_tx, id) => id);
    const live = await save();
    const retained = await save();
    const due = await save();
    const deferred = await save();
    for (const id of [retained, due, deferred])
      await connection.db.transaction((tx) => files.retire(tx, id));
    await connection.db
      .update(storedFiles)
      .set({ deleteAfter: new Date(0) })
      .where(eq(storedFiles.id, due));
    await connection.db
      .update(storedFiles)
      .set({
        deleteAfter: new Date(0),
        retryAfter: new Date(Date.now() + 60 * 60_000),
      })
      .where(eq(storedFiles.id, deferred));

    const commands = websiteMaintenance(
      { appId: "chalmers-sangkor", environment: "staging", version: "1.2.3" },
      files,
      () => {},
    );
    const request = {
      requestId: crypto.randomUUID(),
      expectedVersion: "1.2.3",
      actorId: "github:1234",
    };
    const result = await commands.execute(
      "storage-cleanup",
      request,
      "fixture-ops",
    );
    expect(result).toMatchObject({
      outcome: "succeeded",
      values: { deleted: 1, failed: 0 },
    });
    expect(
      await commands.execute("storage-cleanup", request, "fixture-ops"),
    ).toEqual(result);
    await expect(objects.read("files/" + due)).rejects.toThrow("missing");
    for (const id of [live, retained, deferred])
      expect(await objects.read("files/" + id)).toEqual(bytes);
    const [reservation] = await connection.db
      .select()
      .from(mediaVersions)
      .where(eq(mediaVersions.id, pending.id));
    expect(reservation).toMatchObject({ ready: false, deletionPending: false });
    expect(JSON.stringify(result)).not.toContain(due);
  } finally {
    if (pendingId)
      await connection.db
        .delete(mediaVersions)
        .where(eq(mediaVersions.id, pendingId));
    await objects.dispose();
    await connection.close();
  }
});
