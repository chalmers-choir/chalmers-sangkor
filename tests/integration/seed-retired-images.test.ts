import { expect, test, setSystemTime } from "bun:test";
import { createDatabase } from "../../src/db/client";
import { publicationStore } from "../../src/lib/publication/store";
import {
  frontPageContract,
  frontPageId,
} from "../../src/features/front-page/contract";
import { choirContract } from "../../src/features/choirs/contract";
import { originalHeroImage } from "../../src/features/front-page/seed";
import { originalChoirImages } from "../../src/features/choirs/seed";
import { mediaStore } from "../../src/features/media/store";
import { privateStorage } from "../../src/features/media/storage";
import { requireDisposableDatabase } from "./disposable";
requireDisposableDatabase();

// Retires the seeded images and edits shared units, so it needs a database of
// its own. test:server does not run it.

test("repeated seed preserves edited units after their original images are retired", async () => {
  const connection = createDatabase(process.env.DATABASE_URL!);
  try {
    const front = publicationStore(
      connection.db,
      "front-page",
      frontPageContract,
    );
    const choir = publicationStore(connection.db, "choir", choirContract);
    const replacement = "/media/796c8ea8-9d3d-4e69-8c91-81e01525e001/";
    let hero = await front.read(frontPageId);
    hero = await front.save(frontPageId, hero.version, {
      ...hero.working,
      image: replacement,
      title: "Owner edited hero",
    });
    hero = await front.publish(frontPageId, hero.version);
    hero = await front.publish(frontPageId, hero.version);
    let kk = await choir.read("choir:kk");
    kk = await choir.save("choir:kk", kk.version, {
      ...kk.working,
      image: replacement,
      description: "Owner edited choir",
    });
    kk = await choir.publish("choir:kk", kk.version);
    kk = await choir.publish("choir:kk", kk.version);
    const library = mediaStore(connection.db, privateStorage);
    setSystemTime(new Date(Date.now() + 11 * 60 * 1000));
    for (const id of [originalHeroImage.id, originalChoirImages[0].id])
      expect((await library.remove(id)).removed).toBe(true);
    setSystemTime();
    const seed = Bun.spawn(
      [
        "bun",
        "--preload",
        "./tests/support/blob-preload.cjs",
        "scripts/seed.ts",
      ],
      { env: process.env, stdout: "ignore", stderr: "inherit" },
    );
    expect(await seed.exited).toBe(0);
    expect(await front.read(frontPageId)).toEqual(hero);
    expect(await choir.read("choir:kk")).toEqual(kk);
    for (const id of [originalHeroImage.id, originalChoirImages[0].id]) {
      const retired = await library.pending(id);
      expect(retired.deletionPending).toBe(true);
      expect(await privateStorage.get(retired.pathname)).toBeNull();
    }
    const missingId = `choir:missing-${crypto.randomUUID()}`;
    await expect(
      choir.import(
        missingId,
        { ...kk.working, image: `/media/${originalChoirImages[0].id}/` },
        true,
        [],
      ),
    ).rejects.toThrow();
    await expect(choir.read(missingId)).rejects.toThrow();
  } finally {
    setSystemTime();
    await connection.close();
  }
});
