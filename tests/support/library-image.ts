import { readFile } from "node:fs/promises";

import { createDatabase } from "../../src/db/client";
import { mediaStorage } from "../../src/features/media/storage";
import { mediaStore } from "../../src/features/media/store";

/** Adds a photo to the Image Library, as a finished upload, and returns its id. */
export async function libraryImage(alt: string, credit: string) {
  const connection = createDatabase(process.env.DATABASE_URL!);
  try {
    const library = mediaStore(connection.db, mediaStorage());
    const bytes = await readFile("scripts/media-import/christmas-concert.webp");
    const prepared = await library.prepare({
      alt,
      credit,
      contentType: "image/webp",
      size: bytes.length,
    });
    await library.complete(
      prepared.id,
      new Request("http://localhost", {
        method: "PUT",
        headers: { "content-type": "image/webp" },
        body: new Uint8Array(bytes),
      }),
    );
    return prepared.id;
  } finally {
    await connection.close();
  }
}
