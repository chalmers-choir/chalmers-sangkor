import { join } from "node:path";
import { readFile } from "node:fs/promises";
import type { PublicationDatabase } from "../src/lib/publication/store";
import { mediaStore } from "../src/features/media/store";
import { mediaStorage } from "../src/features/media/storage";
import {
  originalFrontPage,
  originalHeroImage,
} from "../src/features/front-page/seed";

export async function importHeroImage(
  db: PublicationDatabase,
  objects = mediaStorage(),
) {
  const library = mediaStore(db, objects);
  const existing = await library
    .pending(originalHeroImage.id)
    .catch((error) => {
      if (error.status === 404) return null;
      throw error;
    });
  if (existing?.ready) return;
  // Keep the static URL available for existing Open Graph metadata.
  const bytes = await readFile(
    join(process.cwd(), "public/images/choir-outdoors.webp"),
  );
  const pending = await library.prepare(
    {
      alt: originalFrontPage.alt,
      credit: originalFrontPage.credit,
      contentType: "image/webp",
      size: bytes.length,
    },
    originalHeroImage,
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
