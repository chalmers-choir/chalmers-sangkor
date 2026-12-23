import { readFile } from "node:fs/promises";

import { createDatabase } from "../../src/db/client";
import { privateStorage } from "../../src/features/media/storage";
import { mediaStore } from "../../src/features/media/store";

/** Adds a photo to the Image Library, as a finished upload, and returns its id. */
export async function libraryImage(alt: string, credit: string) {
  const connection = createDatabase(process.env.DATABASE_URL!);
  try {
    const library = mediaStore(connection.db, privateStorage);
    const bytes = await readFile("scripts/media-import/christmas-concert.webp");
    const prepared = await library.prepare({
      alt,
      credit,
      contentType: "image/webp",
      size: bytes.length,
    });
    await privateStorage.put(prepared.pathname, bytes, "image/webp");
    await library.complete(prepared.id, prepared.pathname);
    return prepared.id;
  } finally {
    await connection.close();
  }
}
