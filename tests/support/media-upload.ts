import { applicationStorage } from "@chalmers-choir/storage";
import { storedFiles } from "@chalmers-choir/storage/files";
import { inArray } from "drizzle-orm";
import type { PublicationDatabase } from "../../src/lib/publication/store";

/** Real, disposable Garage storage; remove only this test's file objects and registry rows. */
export function fixtureObjects(db: PublicationDatabase) {
  const objects = applicationStorage(
    "chalmers-sangkor",
    {
      ...process.env,
      ENVIRONMENT: "test",
      APP_ORIGIN: "http://127.0.0.1",
    },
    { local: "required" },
  );
  const keys = new Set<string>();
  return {
    ...objects,
    async write(key: string, bytes: Uint8Array, type: string) {
      keys.add(key);
      await objects.write(key, bytes, type);
    },
    async dispose() {
      for (const key of keys) await objects.delete(key);
      if (keys.size)
        await db.delete(storedFiles).where(
          inArray(
            storedFiles.id,
            [...keys].map((key) => key.slice("files/".length)),
          ),
        );
    },
  };
}

export function imageUpload(bytes: Uint8Array, type = "image/webp") {
  return new Request("http://localhost", {
    method: "PUT",
    headers: { "content-type": type },
    body: Uint8Array.from(bytes),
  });
}
