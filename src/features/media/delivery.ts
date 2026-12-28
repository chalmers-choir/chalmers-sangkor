import { and, eq, inArray, sql } from "drizzle-orm";
import { mediaVersions, publicationUnits } from "@/db/schema";
import type { PublicationDatabase } from "@/lib/publication/store";
import { imageAddress, imageVersion } from "./contract";
import { hasImagePlacement, imagePlacementAddresses } from "./placements";
import { StorageError } from "@chalmers-choir/storage";
import { createHash } from "node:crypto";
import type { managedImages } from "./storage";

export function imageDelivery(
  db: PublicationDatabase,
  files: ReturnType<typeof managedImages>,
) {
  return {
    async publicImageIds() {
      const placements = await db
        .selectDistinct({
          address: sql<string>`jsonb_array_elements_text(${imagePlacementAddresses(publicationUnits.current)})`,
        })
        .from(publicationUnits)
        .where(eq(publicationUnits.hidden, false));
      const ids = placements
        .map(({ address }) => imageVersion(address))
        .filter((id) => id !== null);
      if (!ids.length) return [];
      const rows = await db
        .select({ id: mediaVersions.id })
        .from(mediaVersions)
        .where(
          and(
            inArray(mediaVersions.id, ids),
            eq(mediaVersions.ready, true),
            eq(mediaVersions.deletionPending, false),
          ),
        );
      return rows.map(({ id }) => id);
    },
    async delivery(id: string, preview: boolean, ifNoneMatch?: string) {
      if (!/^[a-f0-9-]{36}$/.test(id)) return null;
      const [row] = await db
        .select()
        .from(mediaVersions)
        .where(eq(mediaVersions.id, id));
      if (!row?.ready || !row.fileId) return null;
      if (!preview) {
        // Only visible, published content grants public access.
        const [reference] = await db
          .select({ id: publicationUnits.id })
          .from(publicationUnits)
          .where(
            and(
              eq(publicationUnits.hidden, false),
              hasImagePlacement(publicationUnits.current, imageAddress(id)),
            ),
          )
          .limit(1);
        if (!reference) return null;
      }
      try {
        const bytes = await files.read(row.fileId);
        const etag =
          '"' + createHash("sha256").update(bytes).digest("hex") + '"';
        const match = ifNoneMatch
          ?.split(",")
          .some(
            (value) =>
              value.trim() === "*" || value.trim().replace(/^W\//, "") === etag,
          );
        return {
          statusCode: match ? 304 : 200,
          stream: match ? null : new Blob([Uint8Array.from(bytes)]).stream(),
          blob: { etag },
          contentType: row.contentType,
        };
      } catch (error) {
        if (error instanceof StorageError && error.kind === "missing")
          return null;
        throw error;
      }
    },
  };
}
