import { and, eq, inArray, sql } from "drizzle-orm";
import { mediaVersions, publicationUnits } from "@/db/schema";
import type { PublicationDatabase } from "@/lib/publication/store";
import { imageAddress, imageVersion } from "./contract";
import { hasImagePlacement, imagePlacementAddresses } from "./placements";
import type { ImageStorage } from "./storage";

export function imageDelivery(db: PublicationDatabase, storage: ImageStorage) {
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
      if (!row?.ready) return null;
      if (!preview) {
        // Only current snapshots grant delivery; drafts and previous versions do not.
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
      const result = await storage.get(row.pathname, ifNoneMatch);
      if (!result) return null;
      return { ...result, contentType: row.contentType };
    },
  };
}
