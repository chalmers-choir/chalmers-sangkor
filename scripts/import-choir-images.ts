import { join } from "node:path";
import { readFile } from "node:fs/promises";
import type { PublicationDatabase } from "../src/lib/publication/store";
import { mediaStore } from "../src/features/media/store";
import { mediaStorage } from "../src/features/media/storage";
import {
  originalChoirs,
  originalChoirImages,
} from "../src/features/choirs/seed";

export async function importChoirImages(
  db: PublicationDatabase,
  missingIds = originalChoirs.map((choir) => choir.id),
  objects = mediaStorage(),
) {
  const library = mediaStore(db, objects);
  for (const [i, image] of originalChoirImages.entries()) {
    if (!missingIds.includes(originalChoirs[i].id)) continue;
    const existing = await library.pending(image.id).catch((error) => {
      if (error.status === 404) return null;
      throw error;
    });
    if (existing?.ready) continue;
    const bytes = await readFile(
      join(process.cwd(), "scripts/media-import", image.file),
    );
    const pending = await library.prepare(
      {
        alt: originalChoirs[i].content.alt,
        credit: originalChoirs[i].content.credit,
        contentType: "image/webp",
        size: bytes.length,
      },
      { id: image.id, mediaId: image.mediaId },
    );
    await library.complete(
      pending.id,
      new Request("http://localhost", {
        method: "PUT",
        headers: { "content-type": "image/webp" },
        body: new Uint8Array(bytes),
      }),
    );
  }
}
