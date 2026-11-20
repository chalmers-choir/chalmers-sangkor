import { readFile } from "node:fs/promises";
import { eq, sql } from "drizzle-orm";
import { publicationUnits } from "../src/db/schema";
import type { PublicationDatabase } from "../src/lib/publication/store";
import { mediaStore } from "../src/features/media/store";
import { privateStorage } from "../src/features/media/storage";
import { originalConcert } from "../src/features/concerts/seed";

export async function importConcertImage(db: PublicationDatabase) {
  if (!process.env.BLOB_READ_WRITE_TOKEN)
    throw new Error(
      "Private concert photo import requires BLOB_READ_WRITE_TOKEN. For disposable local fixtures run bun run local:media seed [local-db-directory].",
    );
  const library = mediaStore(db, privateStorage);
  const id = "796c8ea8-9d3d-4e69-8c91-81e01525e001";
  const existing = await library.pending(id).catch((error) => {
    if (error.status === 404) return null;
    throw error;
  });
  if (!existing?.ready || !(await privateStorage.get(existing.pathname))) {
    const bytes = await readFile(
      new URL("./media-import/christmas-concert.webp", import.meta.url),
    );
    const pending = await library.prepare(
      {
        alt: originalConcert.detailAlt,
        credit: originalConcert.imageCredit,
        contentType: "image/webp",
        size: bytes.length,
      },
      { id, mediaId: "796c8ea8-9d3d-4e69-8c91-81e01525e000" },
    );
    if (!(await privateStorage.get(pending.pathname)))
      await privateStorage.put(pending.pathname, bytes, "image/webp");
    await library.complete(id, pending.pathname);
  }
  // Explicitly migrate only the legacy reference, preserving every edited field and all snapshots.
  await db.transaction(async (tx) => {
    const rows = await tx
      .select()
      .from(publicationUnits)
      .where(eq(publicationUnits.kind, "concert"))
      .for("update");
    for (const row of rows) {
      const migrate = (value: unknown) => {
        if (
          value &&
          typeof value === "object" &&
          "image" in value &&
          value.image === "/images/christmas-concert.webp"
        )
          return { ...value, image: originalConcert.image };
        return value;
      };
      const working = migrate(row.working),
        current = migrate(row.current),
        previous = migrate(row.previous);
      if (
        working !== row.working ||
        current !== row.current ||
        previous !== row.previous
      )
        await tx
          .update(publicationUnits)
          .set({
            working,
            current,
            previous,
            version: sql`${publicationUnits.version} + 1`,
          })
          .where(eq(publicationUnits.id, row.id));
    }
  });
}
