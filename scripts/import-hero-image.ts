import { readFile } from "node:fs/promises";
import type { PublicationDatabase } from "../src/lib/publication/store";
import { mediaStore } from "../src/features/media/store";
import { privateStorage } from "../src/features/media/storage";
import {
  originalFrontPage,
  originalHeroImage,
} from "../src/features/front-page/seed";

export async function importHeroImage(db: PublicationDatabase) {
  if (!process.env.BLOB_READ_WRITE_TOKEN)
    throw new Error(
      "Private hero photo import requires BLOB_READ_WRITE_TOKEN.",
    );
  const library = mediaStore(db, privateStorage);
  const existing = await library
    .pending(originalHeroImage.id)
    .catch((error) => {
      if (error.status === 404) return null;
      throw error;
    });
  if (existing?.ready && (await privateStorage.get(existing.pathname))) return;
  // Keep the static URL available for existing Open Graph metadata.
  const bytes = await readFile(
    new URL("../public/images/choir-outdoors.webp", import.meta.url),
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
  if (!(await privateStorage.get(pending.pathname)))
    await privateStorage.put(pending.pathname, bytes, "image/webp");
  await library.complete(originalHeroImage.id, pending.pathname);
}
