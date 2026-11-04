import { expect, test } from "bun:test";
import { eq } from "drizzle-orm";
import { createDatabase } from "../../src/db/client";
import { publicationUnits } from "../../src/db/schema";
import { publicationStore } from "../../src/lib/publication/store";
import { concertContract } from "../../src/lib/concerts/contract";
import { originalConcert } from "../../src/content/concert-import";
import { importConcertImage } from "../../scripts/import-concert-image";
import { requireDisposableDatabase } from "./disposable";
requireDisposableDatabase();
test("explicit image import upgrades every legacy snapshot while preserving edited copy and attribution, and is repeatable", async () => {
  const connection = createDatabase(process.env.DATABASE_URL!);
  const id = "concert:legacy-" + crypto.randomUUID();
  const legacy = {
    ...originalConcert,
    slug: id.replace(":", "-"),
    longDescription: undefined,
    paragraphs: [
      "Ägarens första redigerade stycke.",
      "Ägarens andra redigerade stycke.",
    ],
    image: "/images/christmas-concert.webp",
  };
  try {
    await connection.db.insert(publicationUnits).values({
      id,
      kind: "concert",
      paths: ["/"],
      working: {
        ...legacy,
        title: "Edited draft",
        imageCredit: "Draft attribution",
      },
      current: {
        ...legacy,
        title: "Edited live",
        imageCredit: "Recorded attribution",
      },
      previous: {
        ...legacy,
        title: "Restorable copy",
        imageCredit: "Previous attribution",
      },
    });
    await importConcertImage(connection.db);
    const store = publicationStore(connection.db, "concert", concertContract);
    const state = await store.read(id);
    expect(state.working).toMatchObject({
      title: "Edited draft",
      longDescription:
        "Ägarens första redigerade stycke.\n\nÄgarens andra redigerade stycke.",
      imageCredit: "Draft attribution",
      image: originalConcert.image,
    });
    expect(state.current).toMatchObject({
      title: "Edited live",
      imageCredit: "Recorded attribution",
      image: originalConcert.image,
    });
    expect(state.previous).toMatchObject({
      title: "Restorable copy",
      imageCredit: "Previous attribution",
      image: originalConcert.image,
    });
    expect(state.version).toBe(2);
    await importConcertImage(connection.db);
    expect(await store.read(id)).toEqual(state);
    await expect(store.restore(id, state.version)).rejects.toThrow(
      "kan inte återställas",
    );
    expect((await store.read(id)).current?.title).toBe("Edited live");
    expect((await store.read(id)).working.title).toBe("Edited draft");
  } finally {
    await connection.db
      .delete(publicationUnits)
      .where(eq(publicationUnits.id, id));
    await connection.close();
  }
});
